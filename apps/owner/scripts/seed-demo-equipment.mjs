/**
 * Demo data for the equipment site: a water treatment plant, four levels deep.
 *
 *   Water Treatment Plant, Pune            (group: no warranty of its own)
 *   ├ Sewage Treatment Unit A1             machine with its own AMC
 *   │ ├ Feed Pump 1 … PLC Control Panel    five pumps + a panel
 *   │ │ └ Feed Pump 1 motor                a part inside a part
 *   ├ Effluent Holding Tank T2 (+ 2 sensors)
 *   └ Aeration Blower Skid B1 (+ 2 blowers)
 *
 * Dates are relative to the day the script runs, so "18 days left" stays true.
 * Every id starts with `demo-`, so --delete removes exactly these and nothing
 * the user saved themselves.
 *
 *   node scripts/seed-demo-equipment.mjs --user <cognito sub>            DynamoDB batch (put)
 *   node scripts/seed-demo-equipment.mjs --user <cognito sub> --delete   DynamoDB batch (delete)
 *   node scripts/seed-demo-equipment.mjs --api                           GET /products response shape
 *
 * Writes go straight to DynamoDB (the API's proof-of-purchase rule would
 * refuse demo rows without invoice photos) — so they also skip the seller
 * mirror and notifications, which is what demo data should do. Pipe the batch
 * to `aws dynamodb batch-write-item --request-items file://…`.
 */
// The DynamoDB table, from the environment so no AWS resource name is committed.
const TABLE = process.env.DATA_TABLE ?? "";

const args = process.argv.slice(2);
const userId = args.includes("--user") ? args[args.indexOf("--user") + 1] : "";
const mode = args.includes("--api") ? "api" : args.includes("--delete") ? "delete" : "put";
if (mode !== "api" && !TABLE) {
  console.error("Set DATA_TABLE to the DynamoDB table name (see apps/admin/.env.local)");
  process.exit(1);
}
if (mode !== "api" && !userId) {
  console.error("--user <cognito sub> is required");
  process.exit(1);
}

const now = new Date();
const TODAY = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
function plus({ days = 0, months = 0, years = 0 }) {
  const d = new Date(TODAY);
  d.setUTCFullYear(d.getUTCFullYear() + years, d.getUTCMonth() + months, d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// [id, parentId, fields]
const ROWS = [
  ["plant", "", { name: "Water Treatment Plant, Pune", kind: "GROUP" }],

  ["stp-a1", "plant", { name: "Sewage Treatment Unit A1", brand: "Hydroflux", model: "STP-250KLD", serial: "STP-A1-2024-0417",
    vendor: "Hydroflux Water Systems", cost: 4850000, invoice: "HF/24-25/1182", warranty: "36-month AMC",
    purchased: plus({ years: -2, months: -1 }), expires: plus({ months: 11 }) }],
  ["stp-a1-p1", "stp-a1", { name: "Feed Pump 1", brand: "Grundfos", model: "NB 65-200/219", serial: "GF-NB-77201",
    vendor: "Grundfos Pumps India", cost: 186000, invoice: "GP/24-25/0912", warranty: "24 months",
    purchased: plus({ years: -1, months: -9 }), expires: plus({ months: 3 }) }],
  ["stp-a1-p1-m", "stp-a1-p1", { name: "Feed Pump 1 motor, 7.5 kW", brand: "Siemens", model: "1LE1 7.5kW IE3", serial: "SM-1LE1-30412",
    vendor: "Siemens India", cost: 42000, invoice: "SI/25-26/0131", warranty: "24 months",
    purchased: plus({ months: -10 }), expires: plus({ months: 14 }) }],
  ["stp-a1-p2", "stp-a1", { name: "Sludge Pump 2", brand: "Grundfos", model: "SEG.40.12.2.50B", serial: "GF-SEG-77318",
    vendor: "Grundfos Pumps India", cost: 214000, invoice: "GP/24-25/0912", warranty: "24 months",
    purchased: plus({ years: -1, months: -8 }), expires: plus({ months: 4 }) }],
  ["stp-a1-p3", "stp-a1", { name: "Dosing Pump 3", brand: "ProMinent", model: "Beta BT4b", serial: "PM-BT4-20934",
    vendor: "ProMinent Fluid Controls", cost: 64500, invoice: "PF/25-26/0221", warranty: "12 months",
    purchased: plus({ months: -11, days: -12 }), expires: plus({ days: 18 }) }],
  ["stp-a1-p4", "stp-a1", { name: "Backwash Pump 4", brand: "Kirloskar", model: "DB-65/26", serial: "KB-DB-45120",
    vendor: "Kirloskar Brothers", cost: 98000, invoice: "KB/23-24/3301", warranty: "18 months",
    purchased: plus({ years: -1, months: -8 }), expires: plus({ months: -2 }) }],
  ["stp-a1-p5", "stp-a1", { name: "Recirculation Pump 5", brand: "Grundfos", model: "CRE 15-3", serial: "GF-CRE-81044",
    vendor: "Grundfos Pumps India", cost: 232000, invoice: "GP/25-26/0455", warranty: "36 months",
    purchased: plus({ years: -1 }), expires: plus({ years: 2 }) }],
  ["stp-a1-plc", "stp-a1", { name: "PLC Control Panel", brand: "Siemens", model: "SIMATIC S7-1200", serial: "SM-S7-660213",
    vendor: "Siemens India", cost: 410000, invoice: "SI/25-26/0088", warranty: "60 months",
    purchased: plus({ years: -2 }), expires: plus({ years: 3 }) }],

  ["tank-t2", "plant", { name: "Effluent Holding Tank T2", brand: "Rototech", model: "EHT-50KL-FRP", serial: "RT-EHT-50-0091",
    vendor: "Rototech Industries", cost: 1240000, invoice: "RT/25-26/0140", warranty: "60 months",
    purchased: plus({ years: -1 }), expires: plus({ years: 4 }) }],
  ["tank-t2-level", "tank-t2", { name: "Ultrasonic Level Sensor", brand: "Endress+Hauser", model: "Prosonic FMU30", serial: "EH-FMU-33190",
    vendor: "Endress+Hauser India", cost: 88000, invoice: "EH/25-26/0612", warranty: "24 months",
    purchased: plus({ months: -10 }), expires: plus({ months: 14 }) }],
  ["tank-t2-flow", "tank-t2", { name: "Electromagnetic Flow Meter", brand: "Endress+Hauser", model: "Promag W 400", serial: "EH-PMW-33204",
    vendor: "Endress+Hauser India", cost: 152000, invoice: "EH/24-25/0488", warranty: "24 months",
    purchased: plus({ years: -1, months: -5 }), expires: plus({ months: 7 }) }],

  ["blower-b1", "plant", { name: "Aeration Blower Skid B1", brand: "Kaeser", model: "BB-68C Skid", serial: "KA-BB68-11027",
    vendor: "Kaeser Compressors India", cost: 1960000, invoice: "KC/25-26/0303", warranty: "24 months",
    purchased: plus({ months: -9 }), expires: plus({ months: 15 }) }],
  ["blower-b1-1", "blower-b1", { name: "Air Blower 1", brand: "Kaeser", model: "OMEGA 42P", serial: "KA-OM42-55810",
    vendor: "Kaeser Compressors India", cost: 348000, invoice: "KC/25-26/0303", warranty: "24 months",
    purchased: plus({ months: -19 }), expires: plus({ months: 5 }) }],
  ["blower-b1-2", "blower-b1", { name: "Air Blower 2", brand: "Kaeser", model: "OMEGA 42P", serial: "KA-OM42-55811",
    vendor: "Kaeser Compressors India", cost: 348000, invoice: "KC/25-26/0303", warranty: "24 months",
    purchased: plus({ months: -19 }), expires: plus({ months: 5 }) }],
];

const nowIso = new Date(TODAY).toISOString();

/** The product as the API returns it (publicProduct shape). */
function apiProduct([id, parentId, f]) {
  const group = f.kind === "GROUP";
  return {
    id: `demo-${id}`,
    name: f.name,
    type: group ? "" : "EQUIPMENT",
    brand: f.brand ?? "",
    manufacturer: f.brand ?? "",
    modelNumber: f.model ?? "",
    serialNumber: f.serial ?? "",
    category: "",
    date: f.purchased ?? "",
    purchaseDate: f.purchased ?? "",
    warranty: f.warranty ?? "",
    warrantyExpiry: f.expires ?? "",
    seller: f.vendor ?? "",
    invoiceNumber: f.invoice ?? "",
    cost: f.cost ? String(f.cost) : "",
    parentId: parentId ? `demo-${parentId}` : "",
    kind: group ? "GROUP" : "",
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

const S = (v) => ({ S: String(v ?? "") });

function dynamoItem(row) {
  const product = apiProduct(row);
  const item = {
    pk: S(`USER#${userId}`),
    sk: S(`PRODUCT#${product.id}`),
    entityType: S("PRODUCT"),
    userId: S(userId),
    consumerUserId: S(userId),
    gsi1pk: S(`PRODUCT_EXPIRY#${userId}`),
    gsi1sk: S(product.warrantyExpiry || "9999-12-31"),
  };
  for (const [key, value] of Object.entries(product)) item[key] = S(value);
  return item;
}

if (mode === "api") {
  console.log(JSON.stringify({ items: ROWS.map(apiProduct) }, null, 2));
} else {
  const requests = ROWS.map((row) => {
    const item = dynamoItem(row);
    return mode === "delete" ? { DeleteRequest: { Key: { pk: item.pk, sk: item.sk } } } : { PutRequest: { Item: item } };
  });
  // BatchWriteItem takes at most 25 requests per call.
  const batches = [];
  for (let i = 0; i < requests.length; i += 25) batches.push({ [TABLE]: requests.slice(i, i + 25) });
  console.log(JSON.stringify(batches));
  console.error(`${mode}: ${requests.length} items for USER#${userId} in ${batches.length} batch(es)`);
}
