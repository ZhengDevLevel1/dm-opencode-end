import { AppRoutes } from "@/app/router";
import { GlobalMascot } from "@/app/global-mascot";
import { BloomTransitionProvider } from "@/components/domain/bloom-transition";

export function App() {
  return (
    <BloomTransitionProvider>
      <GlobalMascot />
      <AppRoutes />
    </BloomTransitionProvider>
  );
}

export default App;
