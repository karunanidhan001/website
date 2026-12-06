import { Suspense } from "react";
import { PasswordSignUp } from "@/components/password-auth";

export const metadata = { title: "Create your account | WarAunty" };

export default function SignUpPage() {
  return (
    <Suspense>
      <PasswordSignUp />
    </Suspense>
  );
}
