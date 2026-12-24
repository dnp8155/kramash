import { useState, useMemo, useEffect } from "react";
import EventStatusVisual from "@/components/help/EventStatusVisual";
import Collapse from "@/components/common/Collapse";
import Card from "@/components/common/Card";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, CalendarDays, Users, UserCircle, Wallet,
  FileText, ReceiptText as Receipt, Calculator, Settings, CreditCard,
  Smartphone, Share2, ChevronDown, ChevronUp, BookOpen,
  Rocket, ClipboardList, Bell, Palette, Shield, Search, X,
  Inbox, IdCard, HardDrive, BarChart3, MessageSquare, Star, Orbit, Bot, Gift, WifiOff, Briefcase, CircleDot
} from "lucide-react";

export const CATEGORIES = [
  {
    id: "getting-started",
    label: "Getting Started",
    icon: Rocket,
    color: "text-primary",
    bg: "bg-primary/10",
    features: [
      {
        icon: Rocket,
        title: "How Kramasha Works",
        desc: "The whole flow, from first enquiry to final payment.",
        steps: [
          "Leads: add every enquiry and set a follow-up date. You get a reminder when it is due.",
          "Events / Projects: turn a won lead into work, then assign your team and services. Clashes are flagged.",
          "Quotation and Invoices: send a quotation for the client to review and sign, then an invoice from the same details.",
          "Financial: record payments against each event or milestone and see what is still pending.",
          "Setup checklist: on the Events page, finish 4 short steps (business profile, roles, team, services; types are optional). Each step opens its form right there. Some are already done from sign-up. Closed it? Preferences → Complete setup brings it back. Roles and services also live in Preferences → Business Setup."
        ]
      },
      {
        icon: BookOpen,
        title: "Onboarding Setup",
        desc: "Set up your workspace when you first join.",
        steps: [
          "After you sign up, you'll land on the Onboarding page.",
          "Pick your type of business (e.g. Photography, Event Management). It sets your work labels (Event, Project…) and can't be changed later.",
          "Enter your name, business name, phone and email.",
          "Add your city (state and country fill in), currency, time zone and financial year start.",
          "Indian businesses can add GST details (optional), then tap 'Create Workspace' and you're ready to go."
        ]
      },
      {
        icon: Bot,
        title: "AI Assistant",
        desc: "Ask about your business, or let it do a job for you.",
        steps: [
          "Tap the bot icon at the top to open the assistant.",
          "Ask about dues, events, clients or how to use Kramasha.",
          "Paste a client's message, or ask it to add a lead, record a payment, add an event or draft a reply. It shows a card first; nothing is saved until you tap Confirm.",
          "While it works you can minimise the chat and carry on. A red dot on the bot icon shows when the reply is ready."
        ]
      },
      {
        icon: LayoutDashboard,
        title: "Dashboard Overview",
        desc: "Your command center for everything happening.",
        steps: [
          "The Dashboard shows key stats: total events, revenue, team wages due, and upcoming events.",
          "Use the Financial Year selector (top-right) to filter stats by FY.",
          "Widgets show team availability, outstanding dues, and upcoming events at a glance.",
          "Click any widget or stat card to jump to the relevant page."
        ]
      }
    ]
  },
  {
    id: "events",
    label: "Events / Work Items",
    icon: CalendarDays,
    color: "text-primary",
    bg: "bg-primary/10",
    features: [
      {
        icon: CalendarDays,
        title: "Create a New Event",
        desc: "Add a new project, event, or work item.",
        steps: [
          "Go to Events page and click 'New Event'.",
          "Select or create a client for this event.",
          "Enter the event title, type, start date, and venue.",
          "For multi-day or non-consecutive events, add all event dates using the date picker.",
          "Set the contract value and assign team members if ready.",
          "Click 'Create Event' — it appears on your dashboard instantly.",
          "Reminders on the Events page: an event happening today shows in green, one in progress (on one of its days) in amber, and between its dates it shows the next day. The list updates by itself at midnight in your workspace timezone."
        ]
      },
      {
        icon: ClipboardList,
        title: "Event Details — Tabs",
        desc: "Manage everything about a single event.",
        steps: [
          "At the top of the page you see the event info: client, dates, venue, contract value, and what you have received, paid and still have left.",
          "Team: Assign team members with per-member booking dates and rates. Conflicts are auto-checked.",
          "Services: Add services and add-ons for this event, and the people providing them.",
          "Payments: Record client receipts and expenses, and see the full payment history.",
          "Financials: Summary cards (Package, Received, Balance, Team Cost, Expenses, Profit), plus quotations and invoices.",
          "Milestones: Split the payment into steps such as advance and final, and link them to invoices.",
          "Notes: Add internal notes and descriptions for your team.",
          "Storage: Note which drive holds this job's files. This tab only shows while the Storage tab is switched on.",
          "Activity: See what happened on this event, including the messages you sent."
        ]
      },
      {
        id: "event-status",
        icon: CircleDot,
        title: "Event Dots & Status Tags",
        desc: "What the dots and tags on events, team members and services mean.",
        visual: "event-status",
        steps: [
          "The dot before an event's name shows how the client's money stands: red nothing received, orange part received, green paid in full, blue more than agreed. It stays orange even when the client has paid in full while a team member or service is still unpaid, and turns green only when everyone is paid. The Events list and the event page always show the same dot.",
          "Team members and services have their own dot on every row: it compares what you have paid that person with their agreed rate, in the same colors. Your own (Self) row follows the client's payment, because your share is never paid out separately. A team member's card on the Team page shows one dot for everything you've paid them against everything they have earned.",
          "On the Team availability calendar the dots mean something else: green available, red booked, amber more than one booking, grey blocked or on leave.",
          "Status: Upcoming before the first date, In Progress from the first date. After the last date the event becomes Completed by itself once nothing is owed (the client has paid in full and every team member and service is paid) or once you mark it Settled. If something is still owed it stays In Progress.",
          "You can also set the status in the event's Activity tab. Choosing Completed while dates are ahead or payments are pending asks you to confirm. Cancelled also asks to confirm and is never changed automatically; a cancelled event drops off your team's upcoming bookings.",
          "Settled: when only a small balance is left, tap Mark as settled inside the event. It gets a Settled tag and reminders stop. Payments, balances and reports don't change, and the dots keep showing the real money. Reopen removes it.",
          "Once an event is Completed or Settled its payments are locked: they can only be voided with a reason, not deleted or re-dated.",
          "You can turn the status dots on or off any time: Preferences → Appearance → Show status dots (a Pro setting). It only hides the dots, including the calendar ones; the tags and everything else stay the same."
        ]
      },
      {
        icon: Share2,
        title: "Share an Event Link",
        desc: "Give your client or team a private page for this event.",
        steps: [
          "Open the event and click 'Share Link'.",
          "Choose Share to Client or Share to Team. Kramasha creates a portal link with a password; share both with them.",
          "They open the link and enter the password to follow the event. Sharing links is a Pro feature."
        ]
      },
      {
        icon: Briefcase,
        title: "Services",
        desc: "What you offer, with rates, so quotations fill in by themselves.",
        steps: [
          "Add services in Preferences → Business Setup → Services, or tap 'Add new service' while assigning a service to an event.",
          "Give each one a default rate and rate type. Quotations and events use them automatically.",
          "Turn off a service you no longer offer; it stays on past events."
        ]
      }
    ]
  },
  {
    id: "clients",
    label: "Clients",
    icon: UserCircle,
    color: "text-primary",
    bg: "bg-primary/10",
    features: [
      {
        icon: UserCircle,
        title: "Manage Clients",
        desc: "Create and track all your clients in one place.",
        steps: [
          "Go to Clients page and click 'New Client'.",
          "Enter name, phone, alternate phone, email, and address. The country flag shows next to the phone title (no + means India).",
          "City auto-fills state and country for Indian cities.",
          "Open any client to see their 360° financial summary and all related events."
        ]
      }
    ]
  },
  {
    id: "team",
    label: "Team Management",
    icon: Users,
    color: "text-primary",
    bg: "bg-primary/10",
    features: [
      {
        icon: Users,
        title: "Add & Manage Team Members",
        desc: "Build your team with roles and rates.",
        steps: [
          "Roles come first: add the jobs your team does (e.g. Lead Photographer, Editor) with a default rate in Preferences → Business Setup → Team Roles. No roles yet? Add one right from the team member form.",
          "Go to the Team page and tap 'Add Team Member'.",
          "Enter name, phone (the country flag shows next to the title) and email, then pick a role. Its rate fills in, and you can change it.",
          "Choose rate type: Per Event, Per Day, or Fixed. When you assign them to an event, you can also pick a member type (e.g. Bride Side / Groom Side).",
          "Open any member to see their bookings, earnings, and payment status."
        ]
      },
      {
        icon: Orbit,
        title: "Show Bookings in Their Own App",
        desc: "For team members who also use Kramasha (every plan).",
        steps: [
          "Open the team member's page and make sure their email is the one they use for Kramasha.",
          "Under Their Kramasha app, tap Turn on. They are asked once in their own app and nothing shows until they accept.",
          "Once they accept, the work you book them for shows in their app under Work from others and on their Availability Calendar in brown, with your business name.",
          "They see only their own dates, role, venue, pay and shared job sheets, never your clients or prices. They get a heads-up if they plan their own work on one of those days, the booking shows in their Reminders that week, and a bell reminder comes the day before.",
          "Turn it off any time, or tap Ask again if they said not now. If you're the team member: Work from others (in the menu) shows your totals from all businesses at the top, then each business (tap to open its jobs, payments and receipts); Hide removes one. Your next 3 jobs from others also show in brown on your Events page; turn that off with Show on Events page."
        ]
      },
      {
        icon: CalendarDays,
        title: "Availability Calendar",
        desc: "See who's booked, available, or on leave.",
        steps: [
          "The Team page shows a monthly availability calendar.",
          "Green = available, red = booked, orange = more than one booking, grey = blocked/leave.",
          "Brown = Work from others: jobs other businesses booked you for (dots on phones, labels on larger screens).",
          "Click a day to see all members' status and bookings for that date.",
          "Assignments with non-consecutive dates and per-member booking ranges are shown accurately."
        ]
      },
      {
        icon: Bell,
        title: "Block Dates (Leave)",
        desc: "Mark team members unavailable for specific dates.",
        steps: [
          "Open the Team page and click 'Block Dates' (or tap a day on the calendar and choose Block).",
          "Pick the team member and the leave date range.",
          "Add a reason: pick one from the list (reasons you've used before are offered again) or type your own. Left empty, it's saved as Leave.",
          "Blocked members won't be assignable to events during those dates."
        ]
      }
    ]
  },
  {
    id: "financial",
    label: "Financial Management",
    icon: Wallet,
    color: "text-success",
    bg: "bg-success/10",
    features: [
      {
        icon: Wallet,
        title: "Record Payments & Expenses",
        desc: "Track every rupee in and out.",
        steps: [
          "Open an event's Payments tab and add a client payment (money received) or an expense. You can also add them from the Financial page.",
          "For team payments, open a team assignment and click the payment icon.",
          "Choose the payment method and enter the amount. The methods follow your workspace currency: Cash, UPI, Bank Transfer, Card, Cheque or Other in INR. Other currencies show their own options, such as Zelle in USD or bank transfer with IBAN in EUR and AED.",
          "All transactions sync to the Financial page and client/member summaries automatically."
        ]
      },
      {
        icon: CalendarDays,
        title: "Financial Years",
        desc: "Organize your books by fiscal year.",
        steps: [
          "Go to Financial page → Financial Years tab.",
          "Create FY records (e.g. FY2026-27) with start and end dates.",
          "Mark one FY as active — it's used for dashboard filtering.",
          "Events auto-map to the correct FY based on their start date."
        ]
      },
      {
        icon: Receipt,
        title: "Share a Receipt",
        desc: "Send a payment receipt to your client.",
        steps: [
          "On the Financial page (or an event's Payments tab), open the ⋮ menu on a payment and choose Share Receipt.",
          "Choose whether your logo shows on this receipt (the logo is a Pro feature). The starting choice is set in Preferences → Shared Logo.",
          "Share the receipt as an image through your phone's share sheet, or download it."
        ]
      },
      {
        icon: BarChart3,
        title: "Reports (including Leads & GST)",
        desc: "Seven views of your books for the financial year you pick.",
        steps: [
          "Go to Financial → Reports and pick the financial year at the top.",
          "Choose Overview, Expenses, By event, Clients, Team, Leads or GST. On a phone, swipe the tab row to see them all.",
          "Leads shows how many enquiries you got, how many were won, your conversion rate, results by source and why leads were lost.",
          "GST adds up the GST on invoices you issued (not drafts or cancelled ones) by month: taxable value, CGST, SGST and IGST. Check it with your accountant before filing.",
          "Tap Export to Excel to download the report you are viewing (an Excel export may need Pro)."
        ]
      },
      {
        icon: Wallet,
        title: "Receivables & Dues",
        desc: "See who owes you and what you owe.",
        steps: [
          "Financial page shows Outstanding Receivables (clients who haven't paid).",
          "Team Wages Due shows pending team payments.",
          "Click any item to jump to the event or member and record a payment."
        ]
      }
    ]
  },
  {
    id: "quotes-invoices",
    label: "Quotations & Invoices",
    icon: FileText,
    color: "text-warning",
    bg: "bg-warning/10",
    features: [
      {
        icon: Calculator,
        title: "Rate Estimator",
        desc: "Quickly build a cost estimate before quoting.",
        steps: [
          "Go to Rate Estimator page.",
          "Select team roles and services from your workspace catalog.",
          "Adjust quantities and add a profit markup percentage.",
          "See the total estimated cost in real-time.",
          "Click 'Create Quotation' to turn the estimate into a formal quote."
        ]
      },
      {
        icon: FileText,
        title: "Create a Quotation",
        desc: "Build and send professional quotes to clients.",
        steps: [
          "Go to Quotations page and click 'New Quotation'.",
          "Select the client and the event (the client is filled in from the event). For a new client with no event yet, type a project name instead. The event is created with that name when the quotation is accepted and synced.",
          "Add items: services, team roles, or custom line items.",
          "Set quantity, days, and rate per item. GST is auto-calculated if enabled.",
          "Apply discount (percent or fixed) and review the grand total.",
          "Choose a PDF template (Modern Style, Classic Minimal or Custom) and set your accent colour. Your logo watermark (Preferences → Quotation → Quotation Logo: on/off and strength) shows on all three.",
          "Click 'Finalize', then 'Share Link' — your client gets a password-protected link to view and sign online."
        ]
      },
      {
        icon: Share2,
        title: "Client Online Signing",
        desc: "Clients sign quotations digitally — no login needed.",
        steps: [
          "After finalizing a quotation, click 'Share Link' and copy the URL.",
          "Optionally set an access password for extra security.",
          "Your client opens the link, reviews the quote, draws their signature, and clicks 'Accept'.",
          "The signed quotation status updates to 'Accepted' in your app automatically."
        ]
      },
      {
        icon: Receipt,
        title: "Create an Invoice",
        desc: "Generate invoices after a quotation is accepted.",
        steps: [
          "From an accepted quotation or the Invoices page, click 'New Invoice'.",
          "Select the event and client. You can pull items from the accepted quotation.",
          "Add packages (with nested events) or simple line items.",
          "Set invoice date, due date, and payment schedule if needed.",
          "Save as draft, then mark 'Sent' when you email it to the client.",
          "Use 'Print / Download' for a professional branded PDF."
        ]
      },
      {
        icon: Receipt,
        title: "Invoice Payment Tracking",
        desc: "Track partial and full payments per invoice.",
        steps: [
          "Open any invoice to see subtotal, GST, grand total, and amount paid.",
          "Record payments against the invoice — status auto-updates (draft → sent → partial → paid).",
          "Balance due is calculated automatically.",
          "From Event Details → Financials tab, see all invoices with quick actions (View, Copy, Link, Print, Edit, Delete)."
        ]
      }
    ]
  },
  {
    id: "leads-profile",
    label: "Leads & My Profile",
    icon: Inbox,
    color: "text-primary",
    bg: "bg-primary/10",
    features: [
      {
        icon: Inbox,
        title: "Track Leads",
        desc: "Follow every enquiry until it becomes a client.",
        steps: [
          "Open Leads and add an enquiry with its name, contact, type of work, date and budget. Free allows 50 leads; Pro is unlimited.",
          "Move it through New, Contacted, Qualified, Negotiation, Won or Lost. When you mark one Lost, pick a reason.",
          "Set a follow-up date, and use the ready-made messages to reply on WhatsApp.",
          "When a lead confirms, convert it into a client and an event in one step.",
          "See your conversion rate in the Insights view, or in Financial → Reports → Leads."
        ]
      },
      {
        icon: IdCard,
        title: "Set Up My Profile",
        desc: "Your own shareable page, such as kramasha.com/p/your-name.",
        steps: [
          "Open My Profile from the menu. Choose your link, then switch on Publish. The link is locked once you save it published, so choose it carefully. Use your own business name: names of well-known companies and Kramasha can't be used.",
          "Add your logo (a Pro feature), a short About, and your social links. The folded Social links card tells you how many links and custom links you added.",
          "Add sections: videos (up to 4), services, testimonials (up to 6), links, text, FAQs (up to 8) and a map (1). Name, reorder or hide each one. The header shows how many items you have used.",
          "Under Show on your profile, choose which contact details visitors can see. Hidden details are not sent to visitors at all.",
          "Tap Save, then View to open your page. Use the share icon in its top-right corner to send it."
        ]
      },
      {
        icon: MessageSquare,
        title: "Inquiry Form on Your Profile",
        desc: "Let visitors send you an enquiry straight from your page.",
        steps: [
          "In My Profile, open Inquiry form and switch on Show inquiry form, then Save. Your profile must be published.",
          "Visitors send their name, phone or email, type of work, one day or up to 15 days, and a message.",
          "It lands in Leads as a new Website lead. You get a bell notification, and on Pro a push alert on your phone.",
          "Inquiries count toward your lead limit (50 on Free). The panel shows how many you have used, and visitors are asked to contact you directly once it is full.",
          "Spam protection is built in and stays out of the way: real visitors almost never see a check."
        ]
      },
      {
        icon: Star,
        title: "Client Reviews",
        desc: "One review per client. You choose which ones show on your profile.",
        steps: [
          "Once a booking is over, the client sees How was your experience? in their Client Portal, on their project page and on the Track page. They tap 1 to 5 stars and can add a few words.",
          "No portal? Open the client in Clients, tap Create review link under Review, then Copy review link or WhatsApp. The link works any time, and the same link lets them edit later.",
          "Each client has one review. Once it is posted it is locked; when another of their bookings finishes, they can update it once more.",
          "You get a notification when a review arrives or changes. Switch it on or off in Preferences → Notifications → Client reviews.",
          "Reviews are private until you choose. Switch on Show on My Profile on the client page, or for all clients at once in My Profile → Client reviews. They appear with stars and the client's name above your testimonials.",
          "Only the client can change what they wrote; you decide whether it is shown."
        ]
      }
    ]
  },
  {
    id: "storage",
    label: "Storage",
    icon: HardDrive,
    color: "text-primary",
    bg: "bg-primary/10",
    features: [
      {
        icon: HardDrive,
        title: "Note Where Your Files Are",
        desc: "Keep track of which drive holds each job's files. Nothing is uploaded.",
        steps: [
          "Open Storage and tap Add drive. Give it a name, then pick a type from the list or type your own (for example LTO tape).",
          "Choose a colour and add an optional note, such as where it is kept.",
          "Open any job's Storage tab and note which drive and folder its files are in, and whether it is the original, a backup or the final version.",
          "Use Needs backup on the Storage page to list jobs that have only one copy.",
          "Don't need the copy counts and backup warnings? Switch Backup tracking off on the Storage page. They disappear from the Storage page and from every Storage tab.",
          "You can also switch the Storage tab off on the Storage page; nothing you saved is lost."
        ]
      }
    ]
  },
  {
    id: "settings-plan",
    label: "Settings & Plan",
    icon: Settings,
    color: "text-muted-foreground",
    bg: "bg-muted",
    features: [
      {
        icon: Settings,
        title: "Workspace Settings",
        desc: "Configure your business profile and GST.",
        steps: [
          "Open Preferences → Profile & Workspace to edit your business name, address, and contact. Your logo now lives on My Profile.",
          "Your currency there also sets your payment options and bank details: UPI, IFSC and a UPI QR code in INR. Other currencies show their own, such as Routing Number in USD, Sort Code in GBP, IBAN and BIC in EUR and AED, or BSB in AUD.",
          "Enable GST and enter your GSTIN, registered business name, and billing address.",
          "Set the default GST rate — applied to new quotations and invoices automatically.",
          "Note: Business type is locked after onboarding for data consistency."
        ]
      },
      {
        icon: Palette,
        title: "Appearance & Preferences",
        desc: "Customize how the app looks and behaves.",
        steps: [
          "Preferences → Appearance: Choose the theme.",
          "Preferences → Notifications: Choose which reminders and alerts you get.",
          "Preferences → Types & Display: Manage event types, team member types (e.g. Bride Side / Groom Side) and what shows on cards.",
          "Changes save automatically and apply across the app."
        ]
      },
      {
        icon: Shield,
        title: "Profile & Session",
        desc: "Manage your account and security.",
        steps: [
          "Preferences → Profile & Workspace: Update your name and contact details.",
          "Preferences → Session: Sign out of this device. Preferences → Security covers your password and App Lock.",
          "Use a strong password. You can reset it from the login page if forgotten."
        ]
      },
      {
        icon: CreditCard,
        title: "Your Plan & Upgrade",
        desc: "Manage your subscription.",
        steps: [
          "Go to Your Plan page to see your current plan (Free or Pro) and usage.",
          "Choose a billing cycle (Monthly, 6 Months or Yearly) to unlock Pro. Pay securely online through Razorpay (UPI, cards, net banking or wallets) right on this page; Pro switches on as soon as the payment goes through, and the receipt is saved under Payment history. If the button says Opens soon, online payment is starting shortly; nothing is charged until then.",
          "Pro is prepaid for the period you pick and never renews by itself, so there is nothing to cancel. When the period ends, your workspace moves back to Free and your data is kept.",
          "Renewing: in the last 15 days of a paid period, Your Plan shows the renewal options. The new period starts after the current one ends, so no days are lost. Before that, the page shows until when Pro runs and when renewal opens. Prices may change over time; you pay the price shown when you renew.",
          "Paying: the checkout shows Kramasha, the plan you picked and the date Pro will run until. Payments are made only from the latest app version; if a newer one is available, Your Plan asks you to tap Update now first (a few seconds, nothing is lost or charged).",
          "Your payments and receipts are listed on the same page once you have paid."
        ]
      },
      {
        icon: Gift,
        title: "Refer & Earn",
        desc: "Invite other businesses. You both get free Pro days.",
        steps: [
          "Open Refer & Earn from the menu. Your link and code open once you have a booking, a client and a team member.",
          "Share the link, or give the code. They type it under 'Have an invite code?' when they sign up.",
          "The new business gets 15 days of Pro. You get 15 days when they make their first Pro payment, added after your current plan ends, for up to 10 rewards.",
          "For new businesses only, one invite each, and a few per device."
        ]
      }
    ]
  },
  {
    id: "pwa",
    label: "Mobile & Offline",
    icon: Smartphone,
    color: "text-primary",
    bg: "bg-primary/10",
    features: [
      {
        icon: Smartphone,
        title: "Install as an App",
        desc: "Use Kramasha like a native app on your phone.",
        steps: [
          "Open the app in your phone's browser (Chrome / Safari).",
          "On the newest Chrome and Edge, tap Install now in More → App & Updates for a one-tap install.",
          "Otherwise tap the browser menu and select 'Add to Home Screen' or 'Install App'.",
          "Launch Kramasha from your home screen — it runs full-screen like a native app.",
          "Works on both Android and iOS."
        ]
      },
      {
        id: "offline-mode",
        icon: WifiOff,
        title: "Offline Mode",
        desc: "What works without internet.",
        steps: [
          "When you lose connection, an orange 'You're offline' banner shows at the top. Tap its small i icon for a short list.",
          "You can still see every page you opened before: Kramasha keeps the last copy on your device, and a strip under the header tells you it may not be the latest. Tap Refresh there once you're back online.",
          "You can add a lead, add a note to a lead and record an expense. They are saved on your device and sent automatically when the connection returns. A strip shows how many are waiting, and if one can't be sent you'll see why and can try again or remove it.",
          "The rate estimator and Sign a PDF also work offline: the estimator uses your saved services and roles, and signing happens on your device, so nothing is uploaded.",
          "Everything else needs internet: payments and income, invoices and quotations, changing or deleting saved records, sending messages, uploading files, signing in and plan upgrades."
        ]
      }
    ]
  }
];

// Help & Support opens the guide straight on one accordion for links like /help?guide=event-status.
function locateFeature(id) {
  for (const cat of CATEGORIES) {
    const idx = cat.features.findIndex((f) => f.id === id);
    if (idx >= 0) return { category: cat.id, key: `${cat.id}-${idx}` };
  }
  return null;
}

function FeatureExtra({ visual }) {
  return visual === "event-status" ? <EventStatusVisual /> : null;
}

export default function FeatureGuide({ openId }) {
  const [openFeature, setOpenFeature] = useState(null);
  const [activeCategory, setActiveCategory] = useState("getting-started");

  useEffect(() => {
    const hit = openId ? locateFeature(openId) : null;
    if (!hit) return;
    setActiveCategory(hit.category);
    setOpenFeature(hit.key);
    const timer = setTimeout(() => document.getElementById(`guide-${hit.key}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 350);
    return () => clearTimeout(timer);
  }, [openId]);
  const [search, setSearch] = useState("");

  const searchResults = useMemo(() => {
    if (!search.trim()) return null;
    const q = search.toLowerCase();
    const results = [];
    CATEGORIES.forEach((cat) => {
      cat.features.forEach((feat) => {
        if (
          feat.title.toLowerCase().includes(q) ||
          feat.desc.toLowerCase().includes(q) ||
          feat.steps.some((s) => s.toLowerCase().includes(q))
        ) {
          results.push({ ...feat, categoryLabel: cat.label, categoryBg: cat.bg, categoryColor: cat.color });
        }
      });
    });
    return results;
  }, [search]);

  const current = CATEGORIES.find((c) => c.id === activeCategory) || CATEGORIES[0];

  return (
    <div className="space-y-5">
      <div className="relative max-w-xl">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
        <input
          type="text"
          data-page-search
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search features — try 'invoice', 'team', 'GST'..."
          className="w-full h-11 pl-10 pr-10 rounded-xl border border-border bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/40 transition-all"
        />
        {search && (
          <button
            onClick={() => setSearch("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {searchResults ? (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {searchResults.length} result{searchResults.length !== 1 ? "s" : ""} for "{search}"
          </p>
          {searchResults.length === 0 ? (
            <Card className="p-8 text-center">
              <Search className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" />
              <p className="text-sm font-medium text-foreground">No features found</p>
              <p className="text-xs text-muted-foreground mt-1">Try a different search term.</p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {searchResults.map((feat, idx) => {
                const Icon = feat.icon;
                const isOpen = openFeature === `search-${idx}`;
                return (
                  <Card key={`search-${idx}`} className={cn("group overflow-hidden transition-all", isOpen && "sm:col-span-2 xl:col-span-3 ring-1 ring-primary/30")}>
                    <button
                      onClick={() => setOpenFeature(isOpen ? null : `search-${idx}`)}
                      className="w-full flex flex-col gap-3 p-5 text-left"
                    >
                      <div className="flex items-center justify-between">
                        <div className={cn("w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105", feat.categoryBg)}>
                          <Icon className={cn("w-5 h-5", feat.categoryColor)} />
                        </div>
                        <div className={cn(
                          "w-7 h-7 rounded-full flex items-center justify-center transition-all",
                          isOpen ? "bg-primary text-primary-foreground rotate-180" : "bg-muted text-muted-foreground"
                        )}>
                          <ChevronDown className="w-4 h-4" />
                        </div>
                      </div>
                      <div>
                        <h4 className="text-base font-semibold text-foreground">{feat.title}</h4>
                        <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{feat.desc}</p>
                        <span className="inline-block mt-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wide">{feat.categoryLabel}</span>
                      </div>
                    </button>
                    <Collapse open={isOpen}>
                      <div className="px-5 pb-5 border-t border-border bg-muted/20">
                        <ol className="space-y-3 mt-4">
                          {feat.steps.map((step, sIdx) => (
                            <li key={sIdx} className="flex gap-3 text-sm text-foreground">
                              <span className={cn("w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5", feat.categoryBg, feat.categoryColor)}>
                                {sIdx + 1}
                              </span>
                              <span className="leading-relaxed">{step}</span>
                            </li>
                          ))}
                        </ol>
                        <FeatureExtra visual={feat.visual} />
                      </div>
                    </Collapse>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col lg:flex-row gap-5">
          <aside className="lg:w-60 shrink-0">
            <div className="lg:sticky lg:top-4 space-y-1">
              {CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const active = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => { setActiveCategory(cat.id); setOpenFeature(null); }}
                    className={cn(
                      "w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-all text-left",
                      active
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-foreground hover:bg-muted"
                    )}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="flex-1 truncate">{cat.label}</span>
                    <span className={cn(
                      "text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0",
                      active ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-muted-foreground"
                    )}>
                      {cat.features.length}
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>

          <div className="flex-1 min-w-0 space-y-3">
            <div className="flex items-center gap-3 pb-1">
              <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", current.bg)}>
                <current.icon className={cn("w-5 h-5", current.color)} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-foreground">{current.label}</h3>
                <p className="text-xs text-muted-foreground">{current.features.length} guide{current.features.length > 1 ? "s" : ""} • click any card to see steps</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {current.features.map((feat, idx) => {
                const Icon = feat.icon;
                const globalIdx = `${current.id}-${idx}`;
                const isOpen = openFeature === globalIdx;
                return (
                  <Card
                    key={globalIdx}
                    id={`guide-${globalIdx}`}
                    className={cn(
                      "group overflow-hidden transition-all cursor-pointer",
                      isOpen && "sm:col-span-2 xl:col-span-3 ring-1 ring-primary/30"
                    )}
                  >
                    <button
                      onClick={() => setOpenFeature(isOpen ? null : globalIdx)}
                      className="w-full flex flex-col gap-3 p-5 text-left"
                    >
                      <div className="flex items-center justify-between">
                        <div className={cn("w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105", current.bg)}>
                          <Icon className={cn("w-5 h-5", current.color)} />
                        </div>
                        <div className={cn(
                          "w-7 h-7 rounded-full flex items-center justify-center transition-all",
                          isOpen ? "bg-primary text-primary-foreground rotate-180" : "bg-muted text-muted-foreground"
                        )}>
                          <ChevronDown className="w-4 h-4" />
                        </div>
                      </div>
                      <div>
                        <h4 className="text-base font-semibold text-foreground">{feat.title}</h4>
                        <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{feat.desc}</p>
                      </div>
                      <div className={cn(
                        "flex items-center gap-1.5 text-xs font-medium pt-1 transition-colors",
                        isOpen ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
                      )}>
                        {isOpen ? (
                          <>Hide steps <ChevronUp className="w-3.5 h-3.5" /></>
                        ) : (
                          <>View {feat.steps.length} steps <ChevronDown className="w-3.5 h-3.5" /></>
                        )}
                      </div>
                    </button>
                    <Collapse open={isOpen}>
                      <div className="px-5 pb-5 border-t border-border bg-muted/20">
                        <ol className="space-y-3 mt-4">
                          {feat.steps.map((step, sIdx) => (
                            <li key={sIdx} className="flex gap-3 text-sm text-foreground">
                              <span className={cn(
                                "w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5",
                                current.bg, current.color
                              )}>
                                {sIdx + 1}
                              </span>
                              <span className="leading-relaxed">{step}</span>
                            </li>
                          ))}
                        </ol>
                        <FeatureExtra visual={feat.visual} />
                      </div>
                    </Collapse>
                  </Card>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}