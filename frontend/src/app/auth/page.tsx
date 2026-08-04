import { LoginForm } from "@/components/login-form"
import { SignupForm } from "@/components/signup-form"

type AuthPageProps = {
  mode: "login" | "signup"
}

export function AuthPage({ mode }: AuthPageProps) {
  return (
    <main className="flex min-h-svh items-center justify-center bg-background p-6">
      <div className={mode === "login" ? "w-full max-w-md" : "w-full max-w-2xl"}>
        {mode === "login" ? <LoginForm /> : <SignupForm />}
      </div>
    </main>
  )
}
