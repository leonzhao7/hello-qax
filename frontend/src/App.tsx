import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"
import { AppShell } from "@/components/layout/AppShell"
import { ThemeProvider } from "@/hooks/useTheme"
import { ToastProvider } from "@/components/ui/toast"
import Dashboard from "@/pages/Dashboard"
import ComponentsPage from "@/pages/ComponentsPage"
import VulnerabilitiesPage from "@/pages/VulnerabilitiesPage"
import ApplicationsPage from "@/pages/ApplicationsPage"
import ApplicationDetailPage from "@/pages/ApplicationDetailPage"
import NotFound from "@/pages/NotFound"
import SettingsPage from "@/pages/SettingsPage"

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<Dashboard />} />
              <Route path="/components" element={<ComponentsPage />} />
              <Route path="/vulnerabilities" element={<VulnerabilitiesPage />} />
              <Route path="/applications" element={<ApplicationsPage />} />
              <Route path="/applications/:id" element={<ApplicationDetailPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/404" element={<NotFound />} />
              <Route path="*" element={<Navigate to="/404" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </ThemeProvider>
  )
}
