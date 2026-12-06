import { LoginForm } from "@/components/login-form";
import { allowedAdminEmail } from "@/lib/backend";

// Read on every request, so a change to ADMIN_EMAIL in .env.local shows after a restart.
export const dynamic = "force-dynamic";

export default function LoginPage() {
  return <LoginForm adminEmail={allowedAdminEmail()} />;
}
