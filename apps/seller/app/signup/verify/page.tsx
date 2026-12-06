import { Suspense } from "react";
import { VerifyEmailPage } from "@/components/auth/verify-email-page";

export const metadata = { title: "Verify your email | WarAunty for Business" };

export default function Page() {
  return (
    <Suspense>
      <VerifyEmailPage />
    </Suspense>
  );
}
