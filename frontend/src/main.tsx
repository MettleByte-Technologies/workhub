import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { QueryClientProvider } from "@tanstack/react-query"

window.addEventListener("error", (e) => {
  document.body.innerHTML += `<div style="color:red;z-index:9999;position:fixed;top:0;left:0;background:white;padding:10px;">${e.message}<br/>${e.filename}:${e.lineno}</div>`;
});
window.addEventListener("unhandledrejection", (e) => {
  document.body.innerHTML += `<div style="color:red;z-index:9999;position:fixed;top:0;left:0;background:white;padding:10px;">Unhandled Rejection: ${e.reason}</div>`;
});
import "./index.css"
import App from "./App.tsx"
import { ThemeProvider } from "@/components/theme-provider.tsx"
import { TooltipProvider } from "./components/ui/tooltip.tsx"
import { Toaster } from "@/components/ui/sonner.tsx"
import { AuthProvider } from "@/hooks/use-auth.ts"
import { queryClient } from "@/lib/query-client.ts"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TooltipProvider>
          <AuthProvider>
            <App />
            <Toaster />
          </AuthProvider>
        </TooltipProvider>      
      </ThemeProvider>
    </QueryClientProvider>
  </StrictMode>
)
