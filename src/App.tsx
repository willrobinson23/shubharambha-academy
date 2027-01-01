import { Suspense, lazy } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/hooks/useAuth";
import { ScrollToTop } from "@/components/ScrollToTop";
import { MrShubhuChatbot } from "@/components/MrShubhuChatbot";
import "./App.css";
import Index from "./pages/Index";

const About = lazy(() => import("./pages/About"));
const Academics = lazy(() => import("./pages/Academics"));
const Events = lazy(() => import("./pages/Events"));
const News = lazy(() => import("./pages/News"));
const Gallery = lazy(() => import("./pages/Gallery"));
const Contact = lazy(() => import("./pages/Contact"));
const Admission = lazy(() => import("./pages/Admission"));
const AdminLogin = lazy(() => import("./pages/admin/AdminLogin"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminEvents = lazy(() => import("./pages/admin/AdminEvents"));
const AdminNews = lazy(() => import("./pages/admin/AdminNews"));
const AdminAdmissions = lazy(() => import("./pages/admin/AdminAdmissions"));
const AdminMessages = lazy(() => import("./pages/admin/AdminMessages"));
const AdminSettings = lazy(() => import("./pages/admin/AdminSettings"));
const AdminReviews = lazy(() => import("./pages/admin/AdminReviews"));
const AdminGallery = lazy(() => import("./pages/admin/AdminGallery"));
const AdminTeams = lazy(() => import("./pages/admin/AdminTeams"));
const AdminSupportStaff = lazy(() => import("./pages/admin/AdminSupportStaff"));
const AdminFinanceManagement = lazy(() => import("./pages/admin/AdminFinanceManagement"));
const AdminAchievers = lazy(() => import("./pages/admin/AdminAchievers"));
const AdminPopup = lazy(() => import("./pages/admin/AdminPopup"));
const AdminMarquee = lazy(() => import("./pages/admin/AdminMarquee"));
const AdminVideos = lazy(() => import("./pages/admin/AdminVideos"));
const AdminChatbot = lazy(() => import("./pages/admin/AdminChatbot"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // Data remains fresh for 5 minutes
      gcTime: 15 * 60 * 1000, // Keep in garbage collection cache for 15 mins
      refetchOnWindowFocus: false, // Prevents aggressive refetching when switching tabs/apps on mobile
      retry: 2, // Only retry twice on slow mobile connections before giving up
    },
  },
});

const PublicChatbotHost = () => {
  const { pathname } = useLocation();
  if (pathname.startsWith("/admin")) return null;
  return <MrShubhuChatbot />;
};

const PageFallback = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <div className="h-9 w-9 rounded-full border-4 border-primary/25 border-t-primary animate-spin" />
  </div>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AuthProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <ScrollToTop />
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/about" element={<About />} />
              <Route path="/academics" element={<Academics />} />
              <Route path="/events" element={<Events />} />
              <Route path="/news" element={<News />} />
              <Route path="/gallery" element={<Gallery />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/admission" element={<Admission />} />
              <Route path="/admin/login" element={<AdminLogin />} />
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/admin/events" element={<AdminEvents />} />
              <Route path="/admin/news" element={<AdminNews />} />
              <Route path="/admin/admissions" element={<AdminAdmissions />} />
              <Route path="/admin/messages" element={<AdminMessages />} />
              <Route path="/admin/reviews" element={<AdminReviews />} />
              <Route path="/admin/gallery" element={<AdminGallery />} />
              <Route path="/admin/teams" element={<AdminTeams />} />
              <Route path="/admin/support-staff" element={<AdminSupportStaff />} />
              <Route path="/admin/finance-management" element={<AdminFinanceManagement />} />
              <Route path="/admin/achievers" element={<AdminAchievers />} />
              <Route path="/admin/popup" element={<AdminPopup />} />
              <Route path="/admin/marquee" element={<AdminMarquee />} />
              <Route path="/admin/videos" element={<AdminVideos />} />
              <Route path="/admin/chatbot" element={<AdminChatbot />} />
              <Route path="/admin/settings" element={<AdminSettings />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
          <PublicChatbotHost />
        </BrowserRouter>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
