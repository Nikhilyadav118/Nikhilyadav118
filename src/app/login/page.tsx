import { Suspense } from "react";
import LoginForm from "./login-form";

export default function Page() {
  return (
    <Suspense fallback={<div className="p-10 text-soft">Loading…</div>}>
      <LoginForm />
    </Suspense>
  );
}
