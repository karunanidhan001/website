import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, QueryCommand } from "@aws-sdk/lib-dynamodb";
import type { EnterpriseProfile } from "@warraunty/core/types";
import { BackendError } from "@/lib/backend";

/**
 * Approved and rejected companies, read straight from the data table. The
 * deployed API has no route that lists them (only the waiting list), so this
 * one read uses the AWS credentials of this computer (`aws configure`).
 *
 * READ ONLY. Every change of status still goes through the API (approve /
 * reject), where the backend checks the admin and records who decided.
 */

/** The statuses this site lists from the table; "waiting" comes from the API. */
export const LISTED_STATUSES = { approved: "ACTIVE", rejected: "REJECTED" } as const;
export type ListedView = keyof typeof LISTED_STATUSES;

export function isListedView(value: string | null): value is ListedView {
  return value === "approved" || value === "rejected";
}

let client: DynamoDBDocumentClient | null = null;
function db(): DynamoDBDocumentClient {
  client ??= DynamoDBDocumentClient.from(
    new DynamoDBClient({
      region: process.env.AWS_REGION || "ap-south-1",
      requestHandler: { connectionTimeout: 5_000, requestTimeout: 10_000 },
      maxAttempts: 2,
    }),
  );
  return client;
}

// Only what the page shows; owner ids and internal keys stay on the server.
const FIELDS = [
  "companyId",
  "companyName",
  "companyEmail",
  "businessAddress",
  "gstNumber",
  "phoneNumber",
  "companyWebsite",
  "authorizedRepresentative",
  "approvalStatus",
  "emailVerified",
  "verifiedAt",
  "rejectionReason",
  "approvedByEmail",
  "approvedAt",
  "rejectedByEmail",
  "rejectedAt",
  "createdAt",
  "updatedAt",
] as const;

function toProfile(item: Record<string, unknown>): EnterpriseProfile {
  const out: Record<string, unknown> = {};
  for (const key of FIELDS) if (item[key] !== undefined) out[key] = item[key];
  return out as unknown as EnterpriseProfile;
}

export async function listCompanies(view: ListedView): Promise<EnterpriseProfile[]> {
  const table = process.env.DATA_TABLE;
  if (!table) {
    const message = "DATA_TABLE isn't set in apps/admin/.env.local.";
    throw new BackendError(message, 500, message);
  }

  const items: Record<string, unknown>[] = [];
  let startKey: Record<string, unknown> | undefined;
  try {
    do {
      const page = await db().send(
        new QueryCommand({
          TableName: table,
          IndexName: "GSI1",
          KeyConditionExpression: "gsi1pk = :status",
          ExpressionAttributeValues: { ":status": `ENTERPRISE_STATUS#${LISTED_STATUSES[view]}` },
          ScanIndexForward: false, // newest decision first
          ExclusiveStartKey: startKey,
        }),
      );
      items.push(...((page.Items ?? []) as Record<string, unknown>[]));
      startKey = page.LastEvaluatedKey;
    } while (startKey);
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    const credentials = /Credential|UnrecognizedClient|InvalidSignature|ExpiredToken|AccessDenied/i.test(name);
    const message = credentials
      ? "Can't read companies from AWS: this computer's AWS credentials are missing or not allowed. Check them with `aws configure`."
      : "Can't read companies from AWS right now. Check your internet connection and try again.";
    throw new BackendError(`DynamoDB query failed: ${name}`, 503, message);
  }
  return items.filter((item) => item.entityType === "ENTERPRISE_PROFILE").map(toProfile);
}
