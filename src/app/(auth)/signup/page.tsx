import { AuthPage } from "../auth-form";

export const metadata = { title: "Create account" };

export default function SignupPage() {
  return <AuthPage mode="signup" />;
}
