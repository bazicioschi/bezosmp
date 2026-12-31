import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/lib/auth";
import Index from "./pages/Index";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Profile from "./pages/Profile";
import UserProfile from "./pages/UserProfile";
import Messages from "./pages/Messages";
import MessagesList from "./pages/MessagesList";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import NotFound from "./pages/NotFound";
import Support from "./pages/Support";
import AdminPanel from "./pages/AdminPanel";
import AICoder from "./pages/AICoder";
import BezoFiles from "./pages/BezoFiles";
import Inbox from "./pages/Inbox";
import CollabPost from "./pages/CollabPost";
import SavedPosts from "./pages/SavedPosts";
import YearlyRecap from "./pages/YearlyRecap";
import { AnniversaryCelebration } from '@/components/AnniversaryCelebration';
import { RecapIntro } from '@/components/RecapIntro';

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AnniversaryCelebration />
          <RecapIntro />
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/user/:userId" element={<UserProfile />} />
            <Route path="/messages" element={<MessagesList />} />
            <Route path="/messages/:recipientId" element={<Messages />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/support" element={<Support />} />
            <Route path="/admin" element={<AdminPanel />} />
            <Route path="/ai-coder" element={<AICoder />} />
            <Route path="/files" element={<BezoFiles />} />
            <Route path="/inbox" element={<Inbox />} />
            <Route path="/collab/:inviteId" element={<CollabPost />} />
            <Route path="/saved" element={<SavedPosts />} />
            <Route path="/recap" element={<YearlyRecap />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
