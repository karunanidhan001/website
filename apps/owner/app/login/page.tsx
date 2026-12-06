import { Suspense } from "react";
import { SignIn } from "@/components/sign-in";

export default function LoginPage() {
  // SignIn reads ?error= and ?next=; Suspense keeps the route static.
  return (
    <Suspense>
      <SignIn />
    </Suspense>
  );
}
