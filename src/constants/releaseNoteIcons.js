// Icons for the release notes (constants/releaseNotes.js names them as strings). Shared by the in-app App Updates page
// and the public Changelog page, so both always show the same icons.
import {
  Star, KeyRound, CalendarClock, Sparkles, Ban, BellRing, CalendarRange, UserCog, Users, ListChecks, Type,
  Hash, CalendarPlus, WifiOff, ShieldCheck, CalendarDays, Calendar, Link2, HardDrive, Lock, ALargeSmall,
  FileText, GitBranch, ReceiptText as Receipt, Landmark, Percent, Eye, UserRoundPen,
  Palette, Mail, Printer, Crown, Smartphone, Share2, Gift, Wallet, MessageSquare, IdCard, Inbox, Zap, Cloud, PackageCheck, Handshake, Orbit, RefreshCw,
} from "lucide-react";

export const NOTE_ICONS = {
  Star, KeyRound, CalendarClock, Sparkles, Ban, BellRing, CalendarRange, UserCog, Users, ListChecks, Type,
  Hash, CalendarPlus, WifiOff, ShieldCheck, CalendarDays, Calendar, Link2, HardDrive, Lock, ALargeSmall,
  FileText, GitBranch, Receipt, Landmark, Percent, Eye, UserRoundPen,
  Palette, Mail, Printer, Crown, Smartphone, Share2, Gift, Wallet, MessageSquare, IdCard, Inbox, Zap, Cloud, PackageCheck, Handshake, Orbit, RefreshCw,
};

export const noteIcon = (name) => NOTE_ICONS[name] || Sparkles;
