// Central changelog. Bump APP_CONFIG.version (src/lib/appConfig.js) with each
// release and add a matching entry here — WhatsNewDialog and the App Updates
// page both read from this single source.
//
// Newest release goes first. Each note can be either a plain string (simple
// bullet) or a rich { icon, title, description } object — WhatsNewDialog and
// the App Updates page render both, but new releases should use the rich
// form so they get an icon badge + heading + description.
export const RELEASE_NOTES = [
  {
    version: "1.2.1.2",
    date: "2026-12-24",
    notes: [
      {
        icon: "Users",
        title: "A fresh look for Clients and Team",
        description: "Clients now show as cards with call and WhatsApp buttons, and quick filters show who has work coming up. Team cards have a View details button. To clean up, open Edit: someone with no history can be deleted, anyone with history is archived and can be restored anytime. Services and roles work the same way.",
      },
      {
        icon: "Inbox",
        title: "Change a lead in one tap",
        description: "Tap a lead's source or Hot / Warm / Cold tag to change it right on the card. The status dropdown shows its colour, and marking a lead Lost asks why inside the card.",
      },
      {
        icon: "Sparkles",
        title: "A quicker assistant",
        description: "The AI assistant starts answering sooner and moves on if it's busy. You can ask it 15 questions a day.",
      },
      {
        icon: "WifiOff",
        title: "Steadier on a weak connection",
        description: "When the internet drops, your events and dashboard keep showing what was saved, and Reminders and the setup card no longer fill up by mistake.",
      },
      {
        icon: "Zap",
        title: "Bug fixes and improvements",
        description: "One notification when you add several team members, roles or services; setup samples marked with a Review button; a public changelog at kramasha.com/changelog; a faster website; and smoother banners, spacing and updates.",
      },
    ],
  },
  {
    version: "1.2.1.1",
    date: "2026-12-22",
    notes: [
      {
        icon: "Lock",
        title: "Unlock first, and faster",
        description: "With App Lock or a passkey on, the lock screen always comes first, and What's New and the update bar wait until you unlock. Passkeys are named after their device and open Face ID or fingerprint by themselves.",
      },
      {
        icon: "Inbox",
        title: "Quotation straight from a lead",
        description: "Tap Quotation on a lead and it opens with the title, client and dates already filled in. Once saved, the lead shows View quotation.",
      },
      {
        icon: "Ban",
        title: "Flag spam leads",
        description: "Mark a junk enquiry as spam with the small shield icon beside the status dropdown and it leaves your leads, board and follow-ups. Pick Spam in the status filter to see them again or undo.",
      },
      {
        icon: "WifiOff",
        title: "Works offline too",
        description: "With no internet you still see your saved data, use the rate estimator and sign a PDF, and you can add a lead, a lead note or an expense. They're sent when you're back online. Tap the info icon in the banner, or open Help Center, to see the list.",
      },
      {
        icon: "Sparkles",
        title: "Bug fixes and small improvements",
        description: "An open quotation page refreshes when the client returns and says once that it was updated. A small icon on a service entry adds or links a team member. The event dot now matches between the list and the event page, with a guide in Help Center. Offline errors read plainly, deleting a workspace now says Pro goes with it, Financial shows full amounts, new passwords are 6 digits, and the onboarding button stays above the bottom bar.",
      },
    ],
  },
  {
    version: "1.2.1.0",
    date: "2026-12-16",
    notes: [
      {
        icon: "Zap",
        title: "Faster pages, instant changes",
        description: "Events, Team and your plan limits now load with one request instead of many. Changing a price, rate, add-on, milestone or payment now shows the moment you tap Save.",
      },
      {
        icon: "Users",
        title: "Add team and services where you need them",
        description: "A team member or service you add while assigning shows up at once and is already picked. The setup checklist asks for roles first and ticks each step straight away.",
      },
      {
        icon: "Sparkles",
        title: "Minor fixes and improvements",
        description: "A new Work from others icon, an offline banner that shows Wi-Fi and mobile data, a minimise button on the AI chat, a clearer passkey card, a simpler invite-code link at sign-up, and clearer help and website pages.",
      },
    ],
  },
  {
    version: "1.2.0.9",
    date: "2026-12-09",
    notes: [
      {
        icon: "MessageSquare",
        title: "The AI assistant can do jobs for you",
        description: "Paste a client's enquiry to add a lead, record a payment, add a booking or draft a reply. You see the details first; nothing is saved until you tap Confirm.",
      },
      {
        icon: "Gift",
        title: "Refer & Earn",
        description: "Invite other businesses. They get 15 days of Pro free, and you get 15 days when they upgrade.",
      },
      {
        icon: "Sparkles",
        title: "Minor fixes and improvements",
        description: "\"This Week\" now always shows the next 7 days (also at the weekend), country flags on phone numbers, one-tap install on the newest Edge and Chrome, a typo check on email at login and sign-up, and a refreshed website.",
      },
    ],
  },
  {
    version: "1.2.0.8",
    date: "2026-12-08",
    notes: [
      {
        icon: "Star",
        title: "Your rating on your profile",
        description: "Turn on Client rating under Your numbers to show the average of the client reviews on your profile.",
      },
      {
        icon: "Mail",
        title: "A better website",
        description: "A contact form instead of WhatsApp, a Pricing page of its own, our story on the home page, and one email for everything: contact@kramasha.com.",
      },
      {
        icon: "Sparkles",
        title: "Minor fixes and improvements",
        description: "Voided payments tucked under the list, lead dates work like event dates, and long addresses fit in My Profile.",
      },
    ],
  },
  {
    version: "1.2.0.7",
    date: "2026-12-05",
    notes: [
      {
        icon: "Star",
        title: "Client reviews, one per booking",
        description: "Clients review once their booking is over, and can update it after their next one is done.",
      },
      {
        icon: "Gift",
        title: "Add-on suggestions",
        description: "Add-on names, expense categories and leave reasons you used before are offered as you type.",
      },
      {
        icon: "Eye",
        title: "Show or hide voided entries",
        description: "A switch on the Financial page hides voided payments from the list; Excel still includes them.",
      },
      {
        icon: "CalendarDays",
        title: "Smarter event lists",
        description: "Top cards follow the selected financial year, Reminders group a client's events together, and gaps between event days no longer show as In Progress.",
      },
      {
        icon: "Sparkles",
        title: "Minor fixes and improvements",
        description: "Faster team and service payments, Back returns to the calendar, clearer help for suspended workspaces.",
      },
    ],
  },
  {
    version: "1.2.0.6",
    date: "2026-11-21",
    notes: [
      {
        icon: "Orbit",
        title: "Work from others",
        description: "Team members on Kramasha see your bookings in their own app, calendar and reminders.",
      },
      {
        icon: "RefreshCw",
        title: "Live updates in portals",
        description: "Client, team, schedule and Track pages show a New update button when something changes.",
      },
      {
        icon: "Link2",
        title: "Link status on every card",
        description: "A green or grey link icon on quotations and invoices jumps straight to Link Sharing.",
      },
      {
        icon: "FileText",
        title: "Several quotations, one event",
        description: "Every accepted quotation on an event adds up: dates, total and team, all combined.",
      },
      {
        icon: "Sparkles",
        title: "Minor fixes and improvements",
        description: "Faster portals, small-letter portal passwords, direct WhatsApp sharing, smoother setup.",
      },
    ],
  },
  {
    version: "1.2.0.5",
    date: "2026-11-19",
    notes: [
      {
        icon: "Star",
        title: "Client reviews",
        description: "Clients rate you from their portal or a review link. Show the best on your profile.",
      },
      {
        icon: "Crown",
        title: "Plan validity at a glance",
        description: "Days left and end date in Your Plan and Preferences, with reminders from 10 days.",
      },
      {
        icon: "BellRing",
        title: "Notifications your way",
        description: "Turn review alerts on or off, cleared alerts stay cleared, and push follows your plan.",
      },
      {
        icon: "Sparkles",
        title: "Minor fixes and improvements",
        description: "Push is offered once in the installed app, plus smoother pages and small fixes.",
      },
    ],
  },
  {
    version: "1.2.0.4",
    date: "2026-11-18",
    notes: [
      {
        icon: "CalendarPlus",
        title: "Duplicate an event",
        description: "Copy its title, client, type, venue and timings into a new one, then pick the dates.",
      },
      {
        icon: "Inbox",
        title: "Smarter leads",
        description: "Convert a lead onto an existing client, spot repeat contacts, and find leads in search.",
      },
      {
        icon: "Users",
        title: "Clearer Team Portal",
        description: "One card per event with all dates and roles; tap the total to see what each role pays.",
      },
      {
        icon: "Smartphone",
        title: "Links open in your browser",
        description: "From the installed app, profile, job sheet and form links open in Safari or Chrome.",
      },
      {
        icon: "Sparkles",
        title: "Minor fixes and improvements",
        description: "Smoother tabs, a Share Kramasha button, a Finalized tag on quotations, and more.",
      },
    ],
  },
  {
    version: "1.2.0.3",
    date: "2026-11-17",
    notes: [
      {
        icon: "Landmark",
        title: "Payments in your currency",
        description: "UPI and IFSC for INR; Zelle, IBAN, Sort code, PayID and more follow your currency.",
      },
      {
        icon: "Users",
        title: "Team Portal shows paid and due",
        description: "Each project shows what is paid and due, and service providers now see their payments.",
      },
      {
        icon: "Wallet",
        title: "Add-ons like payments",
        description: "Add-ons show date, method and details, and Excel shows the contract value with add-ons.",
      },
      {
        icon: "Zap",
        title: "Smarter search and reminders",
        description: "Search shows the client you look for first; reminders update by themselves at midnight.",
      },
      {
        icon: "Sparkles",
        title: "Minor fixes and improvements",
        description: "Watermark on every quotation style, no jump to the top on save, project names, and more.",
      },
    ],
  },
  {
    version: "1.2.0.2",
    date: "2026-11-16",
    notes: [
      {
        icon: "Users",
        title: "A clearer Team Portal",
        description: "Your team sees their own status and can download a receipt for every payment.",
      },
      {
        icon: "UserCog",
        title: "Every quoted role, every date",
        description: "Open roles are checked date by date; filling one opens with its role and dates picked.",
      },
      {
        icon: "FileText",
        title: "Better quotation PDFs",
        description: "Photos keep their shape, the side shows on every style, totals stay with prices hidden.",
      },
      {
        icon: "Share2",
        title: "Smoother sharing",
        description: "Shared links have clear names, and closing the share sheet no longer shows an error.",
      },
      {
        icon: "Sparkles",
        title: "Minor fixes and improvements",
        description: "Reminders say \"yesterday\" correctly, a show-password eye on shared links, and more.",
      },
    ],
  },
  {
    version: "1.2.0.1",
    date: "2026-11-14",
    notes: [
      {
        icon: "BellRing",
        title: "Reminders right on time",
        description: "Event, follow-up and payment reminders now arrive on time, even with the app closed.",
      },
      {
        icon: "CalendarClock",
        title: "See when reminders come",
        description: "Notification settings now show a Saved tick and exactly when your next reminder goes out.",
      },
      {
        icon: "Sparkles",
        title: "Minor fixes and improvements",
        description: "Cleaner summary cards, on-the-day reminders that are never late, and smaller fixes.",
      },
    ],
  },
  {
    version: "1.2.0.0",
    date: "2026-11-12",
    notes: [
      {
        icon: "PackageCheck",
        title: "Track progress, share it with clients",
        description: "A new Track tab follows every deliverable to Delivered, and clients can watch it live.",
      },
      {
        icon: "Zap",
        title: "Much faster, everywhere",
        description: "Changes show instantly, and you can assign several people or services in one go.",
      },
      {
        icon: "CalendarDays",
        title: "Holidays, search and calendar",
        description: "Holidays on the Team calendar, swipe between months, and search that finds everything.",
      },
      {
        icon: "MessageSquare",
        title: "A smarter assistant",
        description: "Neater answers, suggested questions, and Open buttons that take you right there.",
      },
      {
        icon: "Sparkles",
        title: "Smoother, clearer and fixes",
        description: "Search payments on Financial, keyboard shortcuts, more reliable reminders and bug fixes.",
      },
    ],
  },
  {
    version: "1.1.9.7",
    date: "2026-11-06",
    notes: [
      {
        icon: "Wallet",
        title: "Milestones follow payments",
        description: "Every client payment now fills your milestones in order, automatically. Part payments show as Partially Paid, and a Balance milestone appears when your milestones don't cover the full contract. The client portal matches.",
      },
      {
        icon: "CalendarRange",
        title: "Every event, every venue",
        description: "The Team availability calendar now shows every event, even one with no team or services yet. Job sheets and quotations show each day's correct venue, matching your calendar and reminders.",
      },
      {
        icon: "Link2",
        title: "A link to just your inquiry form",
        description: "Copy a new link from My Profile that opens your inquiry form on its own page. Perfect for WhatsApp, an Instagram bio or a QR code. Clients see the thank-you instantly.",
      },
      {
        icon: "Palette",
        title: "A friendlier expenses chart",
        description: "In Reports → Expenses, hover or tap a segment of the new donut to see its amount, or choose All to see every category together.",
      },
      {
        icon: "Sparkles",
        title: "Refinements and bug fixes",
        description: "Events follow their real dates, add-ons are now cards, syncing is quieter, tabs slide smoothly, the GST report shows only when GST is on, and the app opens faster.",
      },
    ],
  },
  {
    version: "1.1.9.6",
    date: "2026-11-03",
    notes: [
      {
        icon: "CalendarClock",
        title: "Timings for events and every day",
        description: "Add an optional start and end time to an event, and a different time for each day in the By date plan. Quotations can carry a time for each day too, copied to the event when accepted. The job sheet, the share-with-team message and the calendar all show the time. Clients never see your quotation timings.",
      },
      {
        icon: "BellRing",
        title: "One reminder for the day of the event",
        description: "In Preferences → Notifications, choose On the day of the event: at a time you pick, or 30 minutes to 3 hours before it starts. A multi-day event reminds you on each day, using that day's time.",
      },
      {
        icon: "Receipt",
        title: "Invoices show Paid when the client has paid",
        description: "Money you record from a client on an event now counts towards that event's invoices, so a fully paid invoice shows Paid instead of Due. Older invoices are corrected when you open them, and voiding a payment puts the invoice back.",
      },
      {
        icon: "CalendarPlus",
        title: "Add to calendar, with time and venue",
        description: "Calendar entries for clients and your team now carry each day's time. The event's main venue is the location, and a day's own venue and the address are in the description. Days without a time stay all-day.",
      },
      {
        icon: "Sparkles",
        title: "Bug fixes, improvements and smoother things",
        description: "Record Payment on an invoice opens with the balance already filled in. The AI assistant is smoother, its progress line is easier to see, and its icon shows a red dot when a reply arrived while the chat was closed. The All Events counts follow the year you pick, the chart switch in Reports is clearer in Night mode, and pop-ups have rounded corners.",
      },
    ],
  },
  {
    version: "1.1.9.5",
    date: "2026-11-02",
    notes: [
      {
        icon: "MessageSquare",
        title: "A better-informed AI assistant",
        description: "The assistant now knows what is switched on for your workspace, such as your plan, GST, the Storage tab and your profile page, and its help has been corrected where it was out of date.",
      },
      {
        icon: "Sparkles",
        title: "Bug fixes, improvements and smoother things",
        description: "A more consistent Preferences menu, links that jump to the right section, and other small fixes and polish.",
      },
    ],
  },
  {
    version: "1.1.9.4",
    date: "2026-10-31",
    notes: [
      {
        icon: "CalendarPlus",
        title: "Add to calendar",
        description: "Clients and your team can now add event dates to their own calendar with one tap. Each day is its own entry, with the venue. Optional, and it never shows amounts.",
      },
      {
        icon: "MessageSquare",
        title: "Close a WhatsApp message you won't send",
        description: "A WhatsApp message that is ready to send now has a close button. Closing it also removes its notification.",
      },
      {
        icon: "Link2",
        title: "Clearer Gmail, WhatsApp and Instagram connections",
        description: "All three now show their status in the same small card. Disconnecting warns you what will be affected, and Instagram explains how to connect a Business or Creator account.",
      },
      {
        icon: "Sparkles",
        title: "Bug fixes, improvements and smoother things",
        description: "Neater invoice PDFs, a smoother theme switch, a calmer AI assistant, a better team calendar on phones, and other small fixes and polish.",
      },
    ],
  },
  {
    version: "1.1.9.3",
    date: "2026-10-30",
    notes: [
      {
        icon: "CalendarDays",
        title: "Rate Estimator, date by date",
        description: "The Rate Estimator now has a By date tab next to Common. Pick a single day or several days, then choose roles and services for each date. Every date gets its own card with a day total, and the grand total adds them all up. Create Quotation opens day-wise on those same dates. Your estimate is remembered on this device until you reset it.",
      },
      {
        icon: "Share2",
        title: "Website inquiry form: Multiple days fixed",
        description: "Choosing Multiple days on the inquiry form embedded on your website no longer shows an error.",
      },
    ],
  },
  {
    version: "1.1.9.2",
    date: "2026-10-29",
    notes: [
      {
        icon: "Share2",
        title: "Inquiry form on your website, now smoother",
        description: "The embedded form now loads straight away and works on your website's sub-pages, with or without www, and on its subdomains. Use the Match your website options in My Profile to make the background see-through and pick your own text, button and field colours. The code updates as you change them. There is also a ready code for website builders that don't accept scripts, and a Preview the form in a new tab link. The Embed feature is in beta.",
      },
      {
        icon: "MessageSquare",
        title: "WhatsApp messages ready to send",
        description: "When a scheduled or automatic WhatsApp message comes due, the full message now waits on the event's Activity tab with a Send on WhatsApp button, and a banner on the event tells you it is ready. The reminder you get opens the event right there.",
      },
      {
        icon: "Sparkles",
        title: "A faster, more reliable assistant",
        description: "Answers no longer stop half way, and you can watch the assistant work through your data step by step. Payment, balance and due amounts are now worked out by Kramasha itself from all your records, so they match your Financial pages. The assistant also knows how to use Kramasha, so ask it how to do things. It now replies in simple, easy-to-read text. Our Terms and Privacy Policy now explain how the assistant uses your data.",
      },
      {
        icon: "Sparkles",
        title: "More reliable, with bug fixes",
        description: "Smoother, more dependable day to day, with a number of small fixes and improvements throughout the app.",
      },
    ],
  },
  {
    version: "1.1.9.1",
    date: "2026-10-28",
    notes: [
      {
        icon: "MessageSquare",
        title: "Ask the Kramasha assistant",
        description: "Tap the assistant button at the top to ask about your own business: who you still need to pay, upcoming events, what each client owes, or a quick summary. It answers in English, Hindi or Gujarati using only your workspace data, and only about Kramasha. Your chat is saved for 30 days, and you can clear it any time. There's a daily limit on questions, shown in the chat.",
      },
      {
        icon: "Mail",
        title: "Message clients on WhatsApp or Gmail",
        description: "Pick a template, check the preview and send it on WhatsApp, or by email from your own Gmail (Pro). Send now or schedule it, and every message is logged on the event's Activity tab. On an event's Financials tab, each quotation and invoice has a share icon that fills in the number, total and balance for you. Emails go from your own address, and Kramasha can only send, never read your mailbox.",
      },
      {
        icon: "CalendarClock",
        title: "Automatic reminders and wishes",
        description: "Payment reminders, coming-up reminders, a thank-you after the event and a yearly anniversary wish can go out on their own, at the days and time you choose. Emails are sent for you with Pro. On WhatsApp you get a nudge with the message ready to send. One switch turns all automatic messages on or off.",
      },
      {
        icon: "CalendarDays",
        title: "Plan every day, by date",
        description: "On the Team and Services tabs, switch to the calendar view to see who is working and which services run on each day. Each day has its own title (picked up from your quotation), venue, status and notes. The old Progress tab is now Activity, with the overall progress and your client messages.",
      },
      {
        icon: "FileText",
        title: "Adjustable logo watermark",
        description: "Choose how faint or bold your logo watermark looks with a new slider in Preferences. It applies to both your quotations and invoices.",
      },
      {
        icon: "Share2",
        title: "Inquiry form on your own website",
        description: "In My Profile, the new Embed on your website card gives you a two-line code to paste on your own website. Visitors see the same form and their inquiries arrive in Leads as usual. For your protection it shows only on the website in your business details, and stays blank on any other site.",
      },
      {
        icon: "Sparkles",
        title: "More improvements",
        description: "A Go to event (or project, appointment and so on) button on saved quotations and invoices. A search box on the FAQ page, with a new answer on Reminders vs Notifications. A clearer active tab in Night mode. Plus small fixes.",
      },
    ],
  },
  {
    version: "1.1.9",
    date: "2026-10-27",
    notes: [
      {
        icon: "Share2",
        title: "Create and share packages",
        description: "Add a package right in Preferences by picking your roles and services, and set the price you charge. Then share it with a client as a clean, ready-to-send image.",
      },
      {
        icon: "Users",
        title: "Team sides on your job sheet",
        description: "Your job sheet can now group the team by side, like Bride Side and Groom Side, in the app, the PDF and the shared link. Switch it on or off in Job Sheet Settings.",
      },
      {
        icon: "Link2",
        title: "Nicer previews for Kramasha pages",
        description: "Sharing the Kramasha home page, About, Terms, Privacy, Contact or FAQ now shows a colourful card with the logo, instead of a plain link.",
      },
      {
        icon: "Sparkles",
        title: "Bug fixes and improvements",
        description: "Small fixes and improvements to make Kramasha smoother and more reliable.",
      },
    ],
  },
  {
    version: "1.1.8.9",
    date: "2026-10-26",
    notes: [
      {
        icon: "Link2",
        title: "Cleaner link previews",
        description: "Quotation, invoice, portal, job sheet and event links, and your public profile, now show a tidy card with the page name when you share them in WhatsApp or iMessage, instead of the general Kramasha preview.",
      },
      {
        icon: "Palette",
        title: "Themes you can see before you pick",
        description: "Contact Sheet, Night and Pastel now show a small preview in their own colours, and Pastel shows its colour choices. Buttons and cards highlight with a border that follows your theme instead of lifting.",
      },
      {
        icon: "Smartphone",
        title: "Smoother on your phone",
        description: "Sign in with Google responds right away, setup no longer flashes for people who already have a workspace, installed-app shortcuts have their own round icons, and pulling down no longer refreshes the page on Android.",
      },
      {
        icon: "Sparkles",
        title: "Bug fixes and improvements",
        description: "Small fixes and improvements to make Kramasha smoother and more reliable.",
      },
    ],
  },
  {
    version: "1.1.8.8",
    date: "2026-10-25",
    notes: [
      {
        icon: "Sparkles",
        title: "Bug fixes and improvements",
        description: "Small fixes and improvements to make Kramasha smoother and more reliable.",
      },
    ],
  },
  {
    version: "1.1.8.7",
    date: "2026-10-24",
    notes: [
      {
        icon: "BellRing",
        title: "Reminders arrive on time",
        description: "A reminder set for 9:00 AM could turn up around 9:30. Reminders are now checked every 30 minutes, so they reach you at the time you chose.",
      },
      {
        icon: "Wallet",
        title: "Total Paid in the portals",
        description: "The Team Portal now shows Total Paid beside Total Earnings and Remaining. The Client Portal shows Total Paid and Balance Due worked out the same way as the client page in the app, so an advance recorded on the event is counted and the numbers match.",
      },
      {
        icon: "ListChecks",
        title: "Job sheet lists you can really type",
        description: "In Deliverables and Equipment, pressing Enter now starts a new line and spaces stay where you type them, so you can add as many items as you need.",
      },
      {
        icon: "Smartphone",
        title: "A smoother start, and a few finishing touches",
        description: "The opening screen fades in and out instead of flicking. On Android, the install sheet no longer shows a big logo at the bottom. Going back on the website returns you to where you were. Links that are no longer available now show the Kramasha logo with the message.",
      },
      {
        icon: "Sparkles",
        title: "Bug fixes and improvements",
        description: "The festive flowers on the Pricing page no longer look too big on a computer screen.",
      },
    ],
  },
  {
    version: "1.1.8.6",
    date: "2026-10-23",
    notes: [
      {
        icon: "Users",
        title: "Team dates and sharing, made clearer",
        description: "Picking working dates for a team member now uses the same date chips as the event page, with a tick on the dates you choose. The project, dates and venue at the top of each dialog line up and show in full. In Share Details, the Map link now has its own box, so you can paste your own Google Maps link.",
      },
      {
        icon: "CalendarRange",
        title: "Events list, nearest first",
        description: "Today, Tomorrow, This Week, This Month and Upcoming now show the soonest event first. Past events stay newest first.",
      },
      {
        icon: "KeyRound",
        title: "More reliable \"Last used\" on sign-in",
        description: "The Last used tag now appears only for the method you really used, including after email sign-ups and Google sign-ins, and is easier to read on the Sign In button.",
      },
      {
        icon: "Crown",
        title: "A clearer plan view",
        description: "Your plan now shows the blue Pro tag, a green Active tick and an orange or red expiry date, on the More page, Your Plan and Preferences. The plan crown icon looks the same everywhere.",
      },
      {
        icon: "Lock",
        title: "App Lock works on phones too",
        description: "The re-lock choice now says \"When the app is closed\" instead of \"On tab close\", and there is a new 1 minute option. The app also checks how long you were away when you come back to it.",
      },
      {
        icon: "Sparkles",
        title: "Bug fixes and improvements",
        description: "Tab bars show a flat edge where more tabs continue, are a little darker, and no longer show the active tab's text late. The Reminders number is now a rounded square and its arrow lines up with the close buttons.",
      },
    ],
  },
  {
    version: "1.1.8.5",
    date: "2026-10-23",
    notes: [
      {
        icon: "ListChecks",
        title: "A friendlier setup guide",
        description: "New workspaces get a short welcome, then a clear setup card with your team, roles, services and profile steps, using your own business wording. Event types are optional, and a How it works guide explains the flow from first enquiry to final payment.",
      },
      {
        icon: "Smartphone",
        title: "A better Home Screen icon on iPhone",
        description: "On iPhone and iPad the Kramasha icon uses the transparent logo again, so it can follow your light, dark and tinted Home Screen looks. Android icons and the launch screen stay as they are. To see the new icon, remove the app from your Home Screen and add it again.",
      },
      {
        icon: "KeyRound",
        title: "Smoother sign-in and sign-up",
        description: "Sign-in pages now remember how you signed in last and tag it, so you pick the same method next time. Verification codes arrive reliably, and any problem now comes with a clear message instead of a blank error.",
      },
      {
        icon: "BellRing",
        title: "Calmer, more accurate reminders",
        description: "Each reminder, including lead follow-ups, now arrives only once, even if you use the app on several devices. The number on the app icon matches the unread count in your bell.",
      },
      {
        icon: "Sparkles",
        title: "Bug fixes and improvements",
        description: "Onboarding now fills in the state and country from your city. A steadier Diwali fireworks show on the website, a clearer PRO tag and upgrade sheet for Pro features, and a Request sent state on Your Plan.",
      },
    ],
  },
  {
    version: "1.1.8.4",
    date: "2026-10-22",
    notes: [
      {
        icon: "Sparkles",
        title: "Bug fixes and performance improvements",
        description: "Smoother and more reliable across the app: a steadier Reminders count, a single loading spinner, better-looking shared pages, receipts and inquiry forms, and a few small fixes.",
      },
    ],
  },
  {
    version: "1.1.8.3",
    date: "2026-10-21",
    notes: [
      {
        icon: "Sparkles",
        title: "Bug fixes and performance improvements",
        description: "A cleaner saving indicator across the app, dialogs that open as bottom sheets on phones, a date picker that now opens on Windows, and a livelier Diwali offer on the website.",
      },
    ],
  },
  {
    version: "1.1.8.2",
    date: "2026-10-20",
    notes: [
      {
        icon: "Inbox",
        title: "Notifications you can read in full",
        description: "Long notifications now wrap onto as many lines as they need in the bell, instead of being cut off after two. Push notifications carry the full text too; on Android, pull the notification down to expand it.",
      },
      {
        icon: "Share2",
        title: "Share booking details your way",
        description: "The Share button on a team member or service now shows the message in a card with a Copy button. Tap chips to add the amount, location, a map link, a reporting time or your own note, then copy it, send it on WhatsApp or share it. Service messages greet the provider by name.",
      },
      {
        icon: "Smartphone",
        title: "Install on more Android browsers",
        description: "An Install Kramasha button appears on the website for browsers that support one-tap install. Opera on Android now has its own steps, and the Samsung Internet and Firefox steps are clearer.",
      },
      {
        icon: "FileText",
        title: "Cancellation and refund policy",
        description: "Our Terms of Service now spell out how to cancel Pro, when a refund is given and how long it takes.",
      },
      {
        icon: "Sparkles",
        title: "Tidier public pages",
        description: "About, FAQ, Terms, Privacy and Contact now show the Kramasha logo next to Back, linking home, instead of a footer. The More menu's About & Legal tiles sit in a neat grid.",
      },
    ],
  },
  {
    version: "1.1.8.1",
    date: "2026-10-18",
    notes: [
      {
        icon: "Smartphone",
        title: "Your devices stay in step",
        description: "Changes made on another device now show up without clearing the app. The app refreshes when you come back to it after a few seconds away, when you return to its window, and once a minute while it is open. The capsule above the search bar reads Syncing…, then Synced with a tick, or Not synced if a refresh could not finish. Updating… is now only for app updates.",
      },
      {
        icon: "HardDrive",
        title: "Storage: drive size and folder size",
        description: "Add a drive's total size, such as 4 TB, and the size of each folder in MB, GB or TB. Each drive then shows how much is used and how much is available, with a bar, and warns when folders add up to more than the drive. Both sizes are optional.",
      },
      {
        icon: "Inbox",
        title: "Cleaner profile inquiries",
        description: "An inquiry from your public page now gives you one notification instead of two. Name, phone and email are marked required on the form, and its wording follows your business category, so an architect sees Project and not Event.",
      },
      {
        icon: "Share2",
        title: "Sharing your profile shows your name",
        description: "Sharing your public page now sends your business name with the tagline and the link, so it reads properly when pasted into WhatsApp and other apps. The spacing between cards on the page is also even now.",
      },
      {
        icon: "Mail",
        title: "Contact Us page",
        description: "A new Contact Us page with our support email and reply time is linked from the website footer and the app menu.",
      },
      {
        icon: "Sparkles",
        title: "Smoother and more polished",
        description: "Logos now fade in softly instead of popping in. Public profiles open with the Kramasha loading screen. Terms, Privacy, Contact, About and FAQ end with the Kramasha logo, which takes you home. Storage also gets an overview with a coloured bar per drive and your biggest jobs.",
      },
    ],
  },
  {
    version: "1.1.8",
    date: "2026-10-17",
    notes: [
      {
        icon: "Share2",
        title: "Share your profile, with clearer limits",
        description: "A small share icon in the corner of your public page opens your phone's share sheet, or copies the link on a computer. Each profile section now shows how many items you have used, such as 4 of 6, and the folded Social links card reads 4 links, 2 custom links. A profile can have one map section.",
      },
      {
        icon: "Percent",
        title: "Leads and GST reports",
        description: "Financial → Reports now has a Leads view (conversion rate, results by source, why leads were lost) and a GST view (taxable value with CGST, SGST and IGST by month, from issued invoices). Both export to Excel.",
      },
      {
        icon: "WifiOff",
        title: "Opens faster, and works better offline",
        description: "The app remembers your workspace and the lists you last viewed, so screens open straight away and an Updating… capsule above the search bar shows fresh data arriving. With no internet you see your last-known data with the offline banner. Coming back from the FAQ page is instant too.",
      },
      {
        icon: "ShieldCheck",
        title: "Hidden details stay hidden",
        description: "Phone, email, address and social links you switch off on My Profile are now left out of what is sent to visitors, not just covered on the page. Unsafe links and map embeds from other sites are blocked.",
      },
      {
        icon: "Sparkles",
        title: "Small improvements",
        description: "Share Invoice is now Share Receipt where it shares a receipt. Money icons follow your currency, with AED shown as text. Add drive lets you pick a type or type your own. The Help Center has new guides and five main FAQs with a link to all of them. The Saving… message no longer appears while pages load, and the inquiry panel shows lead usage on Free.",
      },
    ],
  },
  {
    version: "1.1.7.9",
    date: "2026-10-16",
    notes: [
      {
        icon: "IdCard",
        title: "My Profile: your own shareable page",
        description: "Your public profile now has its own page at the top of the menu. Add videos, services, testimonials, a Google Map, links and FAQs in sections you name and order yourself, with your logo and social links in one place.",
      },
      {
        icon: "Inbox",
        title: "Inquiry form on your profile",
        description: "Visitors can send an inquiry for one day or up to 15 days. It arrives in Leads as a new Website lead with a bell and push notification, protected against spam. Follow up and convert it into a client and event.",
      },
      {
        icon: "Share2",
        title: "Shared Logo: invoices and receipts",
        description: "In Preferences, choose whether your logo shows on invoices (PDF and shared link) and set the starting choice for receipts you share. You can still change it on each receipt.",
      },
      {
        icon: "Sparkles",
        title: "Small improvements",
        description: "The selected item in the bottom menu is easier to spot, and the landing page, FAQ, Terms and Privacy Policy now cover My Profile.",
      },
    ],
  },
  {
    version: "1.1.7.8",
    date: "2026-10-15",
    notes: [
      {
        icon: "HardDrive",
        title: "Storage: know where your files are",
        description: "Note which drive and folder each job's files are in. Find them later on the new Storage page.",
      },
      {
        icon: "Lock",
        title: "Payments of completed jobs are locked",
        description: "Completed jobs' payments can't be deleted or changed. The owner can void one with a reason, and it stays on record.",
      },
      {
        icon: "BellRing",
        title: "Reminders at the time you chose",
        description: "Event, payment and lead reminders now arrive at your set time, even when the app is closed.",
      },
      {
        icon: "ALargeSmall",
        title: "Accessibility options",
        description: "Pick Small, Medium or Large text (beta), and make the logo open Dashboard or Events.",
      },
      {
        icon: "Sparkles",
        title: "Bug fixes and improvements",
        description: "Quick-add from the setup checklist, smarter team clash checks, easier date picking, FAQ links and a refreshed About page.",
      },
    ],
  },
  {
    version: "1.1.7.7",
    date: "2026-10-14",
    notes: [
      {
        icon: "Wallet",
        title: "Reports in Financial",
        description: "A new Reports tab shows received vs paid by month, where your money went, profit by event, client dues and team payouts. Switch charts between Area, Bars and Pie, export any view to Excel, or open it from the dashboard's Payments chart. Contract values now include add-ons and extras everywhere.",
      },
      {
        icon: "CalendarClock",
        title: "“Saving changes…” indicator",
        description: "While something saves, the search bar briefly shows “Saving changes…”, so you know to wait. It covers uploads and slower connections too.",
      },
      {
        icon: "Eye",
        title: "Events as cards on phones",
        description: "On phones, each event is now its own card with a soft line after the last one, so the list is easier to scan.",
      },
      {
        icon: "Users",
        title: "Your business card on portals",
        description: "With your public profile on, client and team portals show it as a mini card with your logo, tagline and one-tap Call, WhatsApp and Email.",
      },
      {
        icon: "Sparkles",
        title: "Bug fixes and improvements",
        description: "Receipts take your logo's colours. Free-plan PDFs end with “Made with Kramasha”. You can type your own expense category on an event's Payments tab. Sheets have a clearer handle, and Save and Cancel stay in place when the keyboard opens. Your public profile numbers sit together in an At a Glance card. The website has real app screenshots, new Install and Pricing links, an install guide for your phone, and a festive offer banner.",
      },
    ],
  },
  {
    version: "1.1.7.6",
    date: "2026-10-13",
    notes: [
      {
        icon: "Sparkles",
        title: "Better events, finances and leads",
        description: "Each day of an event's schedule is now a simple row with a Mark done button, and it always follows your event's team, services and add-ons. Add to Calendar now includes your client's name, phone and email. Kramasha asks before your financial year ends if you'd like to create the next one, and the start month locks once your years exist. Dialogs and sheets open and close more smoothly, and on your phone you can swipe a sheet down to close it. Adding an event has a roomier layout on desktop, charts use the full card width, and Leads, Invoices and Quotations share the same search bar as the other pages. Confirmations and the install prompt now appear as clear sheets instead of small browser pop-ups. The Leads icon now matches everywhere.",
      },
    ],
  },
  {
    version: "1.1.7.5",
    date: "2026-10-12",
    notes: [
      {
        icon: "CalendarClock",
        title: "A real lead manager",
        description: "Leads now remind you when a follow-up is due, with a “Follow-ups due” list at the top of the page. Call or WhatsApp a lead in one tap, keep a history of notes and calls for each lead, and see why leads were lost. Switch to the new Board (desktop) to drag leads between stages, or open Insights for your conversion rate and best sources.",
      },
      {
        icon: "FileText",
        title: "Pictures from your phone in quotation PDFs (Beta)",
        description: "On the Modern Style and Custom templates you can now choose pictures from your phone or computer. They stay on that device and are never uploaded, so make the PDF on the same device you picked them on.",
      },
      {
        icon: "ShieldCheck",
        title: "Save your signature",
        description: "After you sign a PDF for the first time, Kramasha asks if you'd like to keep your signature on this device, so you can reuse it with one tap next time.",
      },
      {
        icon: "Gift",
        title: "Launch offer for early users",
        description: "Selected early users can get 1 month of Pro free. Open Your Plan, tap Request Upgrade, and we'll verify and activate it. Your plan page shows when your free month ends and the prices after it.",
      },
      {
        icon: "Eye",
        title: "Smoother pages",
        description: "Pages now open at the very top without a small jump, Back returns you to exactly where you were, and the dashboard remembers whether you hid wage amounts. The Financial page filters are roomier on phones, and Add Transaction sits beside the tabs on desktop.",
      },
      {
        icon: "Sparkles",
        title: "Small fixes",
        description: "Initials in round avatars now ignore brackets (“Abc (xyz)” shows A). Team statements read “Due Now (till date)”. On phones the App Updates page now says “Home screen app” instead of “App window”, and PDF export is shown as available on the Free plan. Cards share the same rounded corners across the app, and your public profile, Terms, Privacy Policy and FAQ are updated for the public release.",
      },
    ],
  },
  {
    version: "1.1.7.4",
    date: "2026-10-11",
    notes: [
      {
        icon: "KeyRound",
        title: "Clearer sign-in errors",
        description: "If your email is registered but the password is wrong, you now see “Incorrect password” instead of being sent to create a new account.",
      },
      {
        icon: "Sparkles",
        title: "Mark as settled fixed",
        description: "Fixed the “Failed to update” error when marking an event as settled.",
      },
      {
        icon: "Crown",
        title: "Pro banner fixed",
        description: "If your Pro plan was assigned by our team, the “Free plan” upgrade banner could still show. Your plan now shows correctly as Pro, and Pro features stay unlocked.",
      },
      {
        icon: "BellRing",
        title: "Upgrade requests reach our team",
        description: "When you tap Request Upgrade, your request now appears on our admin dashboard right away, so we can activate Pro for you faster.",
      },
      {
        icon: "Eye",
        title: "Hide wage amounts on the dashboard",
        description: "Team Wages Due has a new eye icon. Tap it to hide each person's amount while the total stays visible — handy when someone is looking over your shoulder.",
      },
      {
        icon: "Sparkles",
        title: "Show your numbers on the public profile",
        description: "Choose to show Clients served, completed Events or Projects, and Team members on your public page. The wording follows your business type, and everything is off until you switch it on in Settings.",
      },
    ],
  },
  {
    version: "1.1.7.3",
    date: "2026-10-10",
    notes: [
      {
        icon: "Users",
        title: "Accepted quotation → event, done right",
        description: "Syncing now brings over exactly the days you selected, and the message shows the real team, service and milestone counts. A Re-sync button is always there, and roles with no person show a “No member selected” card on the event.",
      },
      {
        icon: "ShieldCheck",
        title: "Mark as settled",
        description: "Once an event is over, close small leftover balances with one tap. It gets a Settled badge and stops all reminders and notifications. You can reopen it any time.",
      },
      {
        icon: "FileText",
        title: "Client PDFs look the same on every phone",
        description: "Text sizes and header icons now come out correctly when a client downloads a quotation on a phone, and the file saves under its proper name.",
      },
      {
        icon: "Palette",
        title: "A new look for your public profile",
        description: "A slowly moving pattern of small icons for your kind of business, coloured from your logo, now fills the header. Visitors can call or WhatsApp you in one tap, open your website, and find your social links in their own colours.",
      },
      {
        icon: "Crown",
        title: "Plans and small fixes",
        description: "Pro status is now accurate in every case — the upgrade banner no longer shows for Pro users, and expired or suspended plans are treated correctly. Team cards list every working day, Team Today shows your Self tag, and Upcoming looks clearer on phones.",
      },
    ],
  },
  {
    version: "1.1.7.2",
    date: "2026-10-09",
    notes: [
      {
        icon: "Wallet",
        title: "Client portal: correct Total Invoiced & Balance Due",
        description: "Draft and cancelled invoices no longer count towards Total Invoiced, and each invoice's balance now uses only the payments recorded against that invoice. Payments for other projects no longer reduce an unrelated balance.",
      },
      {
        icon: "Calendar",
        title: "Project page: dates match the quotation",
        description: "Multiple event dates now read the same way as on the quotation — for example “22 Nov, 09, 10, 11, 12 Dec 2026”.",
      },
      {
        icon: "FileText",
        title: "Excel exports: clearer file names",
        description: "Exports are now named after your business, the page and the date — for example “YourBusiness_Team_09Oct2026.xlsx”. What you see on the page (search and filters) is what gets exported.",
      },
    ],
  },
  {
    version: "1.1.7.1",
    date: "2026-10-09",
    notes: [
      {
        icon: "FileText",
        title: "Quotation & Invoice: calmer to work in",
        description: "Saving now happens in place — the page no longer reloads or jumps back to the top. After a save, the long cards (Terms & Conditions, Bank & UPI, Social Links, Signature, Template Settings, Notes) fold away like an accordion, and you can open any of them with a tap. Saved quotations and invoices open with them closed, so there is far less scrolling. The client's quotation page now lists days in date order.",
      },
      {
        icon: "Users",
        title: "Team on quotations: one person, more than one role",
        description: "Anyone can now be placed in any role slot — people whose main role matches come first, everyone else is listed under “Other team members”. When someone fills more than one role, the event shows a single card such as “Reg Photographer & Hybrid Photographer” with their amounts added together, and the role you chose on the quotation now carries over to the event correctly. Syncing an accepted quotation warns you about roles that still have no person.",
      },
      {
        icon: "Sparkles",
        title: "Faster pages and instant saves",
        description: "Event details now load in one go instead of step by step. A new team or service assignment appears on the event immediately, and editing a service or a team member updates the list at once while the save finishes in the background (it is undone with a message if it fails). Creating records is quicker too, and the plan-usage count refreshes as soon as you add or remove something. Events and Leads now show the upgrade message before the form opens when the plan limit is reached, like Team and Services.",
      },
      {
        icon: "Mail",
        title: "Sign-up checks and new email designs",
        description: "The sign-up page shows the password rules live as you type and tells you immediately whether both passwords match. Every email — verification codes, sign-in code, change of email, invitation, password reset, re-authentication and the welcome email — has a new Kramasha look, and code emails say the code is valid for 10 minutes.",
      },
      {
        icon: "ShieldCheck",
        title: "Smoother sign-in and sign-out",
        description: "Logging in no longer flashes the landing page before your workspace opens, and logging out goes to the login page once instead of showing it twice.",
      },
      {
        icon: "Wallet",
        title: "Clearer payment dots and currency icons",
        description: "The owner's dot on an event now follows the client's payment — red until money comes in, orange for a partial payment, green once paid in full — instead of always showing green. The money icon next to Contract, Payment Progress, Budget and Total Value now matches your workspace currency, and \"Go to Event\" on a lead now has its arrow after the text.",
      },
    ],
  },
  {
    version: "1.1.7",
    date: "2026-10-08",
    notes: [
      {
        icon: "Users",
        title: "Quotation: book by role, pick the member later",
        description: "Choose just a role for a day — the member is optional, because you may not know who is free yet. A role without a member shows “Member not selected yet” and can be given a person later from the same row. Custom items now ask whether they are a team member, a service or another item, and can use an existing role or service or a new one, so they list under the right heading in the PDF.",
      },
      {
        icon: "ListChecks",
        title: "Quotation: review, finalize prompts and dates",
        description: "A read-only Team, Services & Items summary (by date or general) now follows Template Settings, including custom items and deliverables. Finalizing offers to save custom-added roles, members and services to your lists so the event can get their cards, and warns when a role has no member or there is no team or service. Project dates now show as chips like the event form, with unused stretches folded into a “(…N)” chip.",
      },
      {
        icon: "FileText",
        title: "Quotation PDF: duplicates and blank pages",
        description: "Classic PDF lists each role once and “+1 Role” for every extra person, also when team names are hidden, and lists services the same way. The repeated “Events” line is gone, and a quotation or invoice PDF no longer ends with an empty last page. Cards on the quotation and invoice pages now use the same rounded corners as the Rate Estimator.",
      },
      {
        icon: "ListChecks",
        title: "Floating Save bar on Quotation, Invoice and Job Sheet",
        description: "Save, Finalize, Delete and Cancel now float at the bottom of the screen while you scroll, styled like the mobile menu, and glide into the button card when you reach it. An orange dot shows unsaved changes, and Save is only enabled when something changed. On the Job Sheet the bar offers PDF, Share, Print and Save and fades away at the top. Quotation and Invoice buttons are grouped in one card with a More menu.",
      },
      {
        icon: "ShieldCheck",
        title: "“Leave this page?” on Quotation, Invoice and Job Sheet",
        description: "If you have unsaved changes, the phone or browser Back button, the top-bar back arrow, Cancel and closing the tab now ask before you lose them. New documents ask once you have typed something. Moving around with the sidebar or menu does not ask.",
      },
      {
        icon: "Smartphone",
        title: "Smarter mobile menu",
        description: "The round button now follows the page: it shows that page’s own icon with a small + (Events, Clients, Team, Leads, Financial, Quotation, Invoices) and opens its Add form, and on More and Preferences it becomes Search. The More tab uses an ellipsis-circle icon. On iPhone the bar sits closer to the bottom like native apps, and on Android it keeps the frosted look with a stronger fill so text no longer shows through.",
      },
      {
        icon: "Eye",
        title: "Search on More and Preferences (mobile)",
        description: "On a phone, the header search on the More page filters its entries (“Search more”) and on Preferences it finds sections by name or related words such as theme, password or logo (“Search preferences”). On every other page it still searches events, clients and team.",
      },
      {
        icon: "Sparkles",
        title: "Animated numbers",
        description: "Stat cards on the Dashboard, Events, Clients, Team, Leads, Invoices, Quotations, Financial years and the Rate Estimator estimate now count up and glide to new values. Users with reduced motion see the final number straight away.",
      },
      {
        icon: "Wallet",
        title: "Dashboard “Payments” chart",
        description: "The chart is now titled Payments with Received and Paid switches, each with its own line. Paid is team payments plus business expenses, the same as in Financials.",
      },
      {
        icon: "Palette",
        title: "Template settings now work, and matching switches",
        description: "The “Sections to Show” switches in Template Settings were not connected to the PDF. They now hide or show Project Summary, Special Notes, Terms, Payment Method, Bank Details, Social Links and Footer in the PDF and the client link, and stay in step with each section’s own Show in PDF / Show in Link toggles. All switches in the app, including Share with Client, now look the same.",
      },
      {
        icon: "FileText",
        title: "Sign a PDF shows the page right away",
        description: "The PDF preview appears as soon as you upload a file, with < and > buttons and “Page X of N” instead of a dropdown. The signature box only appears once you have a signature.",
      },
      {
        icon: "Share2",
        title: "Fresh landing page",
        description: "The home section has a new look with floating app activity cards around a 2026-style iPhone (Dynamic Island and thin bezels) instead of a dashboard screenshot, and the phone mockups across the page match.",
      },
      {
        icon: "Gift",
        title: "Polish and fixes",
        description: "Loading skeletons were rebuilt to match each page on phone and desktop, and no longer show a doubled header on Clients, Leads and Team. The Reminders bell dot sits on the bell outline, the Rate Estimator add button matches Preferences, the Financial export is an icon on the right of the “Showing” row, the Events search keeps a steady width, and Financial and Event Details no longer open part-way scrolled down.",
      },
    ],
  },
  {
    version: "1.1.6.2",
    date: "2026-10-07",
    notes: [
      {
        icon: "KeyRound",
        title: "One saved password per client and team member",
        description: "A portal password no longer changes behind your back. Sharing again reuses the same link and password, and the password is saved so you can see and copy it on any device. If you do regenerate it, the old password keeps working for 48 hours. Both the client and team cards now have WhatsApp and \u201CCopy link + password\u201D buttons.",
      },
      {
        icon: "ShieldCheck",
        title: "Quotation and invoice links are always password protected",
        description: "Nothing opens until the password is entered \u2014 a password is created for you when you switch a link on, and clients type only the password (no email). Invoices use the password of the quotation they came from. The quotation and invoice pages now show the password with WhatsApp and copy buttons, and the login page carries the Kramasha logo.",
      },
      {
        icon: "Link2",
        title: "Share just the quotation",
        description: "The quotation link has its own on/off switch, so you no longer need to turn on the Client Project Portal to share a quotation. Switching it off really stops the link from opening.",
      },
      {
        icon: "Palette",
        title: "New PDF templates",
        description: "Choose between Classic Minimal, a redesigned Modern Style and Custom. Modern Style has a large cover picture, soft cards, milestone steps and your accent colour, with up to 3 pictures from web links (Google Drive and Dropbox work too). Custom lets you build the PDF from blocks \u2014 cover page, text, lists, tables, pictures, pricing, milestones \u2014 with your own letterhead and footer, and save layouts to reuse. Gold Premium and Navy Gold are retired.",
      },
      {
        icon: "MessageSquare",
        title: "Help & Support tickets reach us",
        description: "Tickets you send from Help & Support now land in a new Support Tickets inbox for the Kramasha team, who can reply and change the status. Replies appear under My Tickets and as a notification, so bugs, ideas and feedback no longer get lost.",
      },
    ],
  },
  {
    version: "1.1.6.1",
    date: "2026-10-06",
    notes: [
      {
        icon: "Receipt",
        title: "Unpaid invoices no longer show \u201CFully paid\u201D",
        description: "An invoice with no payment now shows the full amount due instead of Rs 0 due or Fully paid. This applies to the event page, the Invoices list, the invoice PDF and the client portal, and editing an invoice total keeps the balance right.",
      },
      {
        icon: "ShieldCheck",
        title: "Password on quotation and invoice links",
        description: "Quotation and invoice links ask for the client\u2019s portal password. Clients who open them from their signed-in portal go straight in. The quotation password box now only lights up when you change it.",
      },
      {
        icon: "Printer",
        title: "Better PDFs and preview",
        description: "The preview is now one \u201CPDF Preview\u201D dialog with the real A4 pages, Print and Download. The logo watermark repeats on every page, the big blank gaps are gone, Terms & Conditions use smaller text, and invoices use your business wording (Event, Project\u2026).",
      },
      {
        icon: "Eye",
        title: "Cleaner client pages",
        description: "The invoice page now lists Includes in its own block, like the quotation page. The generic Payment Method box is hidden when your bank details are shown, and the Save button only lights up when something has changed.",
      },
    ],
  },
  {
    version: "1.1.6",
    date: "2026-10-06",
    notes: [
      {
        icon: "Gift",
        title: "Includes / Deliverables on quotations",
        description: "Add what a package covers beyond the days — each item has its own quantity, price, optional note and an Add-on tick. They count in the total, show as their own section on the client link, the client portal, the quotation PDF and the invoice, and are saved with packages.",
      },
      {
        icon: "Wallet",
        title: "Payment status for your clients",
        description: "Milestones now show Paid, Partially paid or Pending on both the quotation page and the client portal. What the client has paid is divided across the milestones in order, and the event\u2019s Milestones tab follows the same rule.",
      },
      {
        icon: "CalendarDays",
        title: "Create the event when the client accepts",
        description: "When a quotation is accepted you are asked whether to create the event (or re-sync a linked one) before anything changes. The event gets the dates, total, team roles, services at the quoted rates and payment milestones, and keeps its own title.",
      },
      {
        icon: "Receipt",
        title: "Invoices that match your quotations",
        description: "Invoice numbers now follow the quotation number (QT-2026-0024 becomes INV-2026-0024). Invoices carry the Scope of Work, separate Payment Terms and Terms & Conditions, and can no longer be saved with a zero total. Editing a quotation or invoice number now actually saves.",
      },
      {
        icon: "Percent",
        title: "Your margin stays your business",
        description: "Type a manual subtotal and the discount (% or fixed) is worked out on it. Clients see Subtotal, Discount and Total — the round-off line is gone from every PDF and portal.",
      },
      {
        icon: "Printer",
        title: "Cleaner, safer PDFs",
        description: "The minimal black quotation and invoice have a fresh look, your logo, name and document number on every page, page numbers, contact icons in one tidy column, your tagline, and the exact booked dates. Text is no longer cut across pages, and notes, terms and long lists wrap properly. Team members show their role (and side) instead of names, and respect Hide team names.",
      },
      {
        icon: "Users",
        title: "Team sides and no double booking",
        description: "Team members show their side with the same colour tags as your team lists. Adding the same person twice on a day is blocked with an inline message. Job sheets list each member\u2019s dates and side, and work even before the quotation is accepted.",
      },
      {
        icon: "Eye",
        title: "Client pages that feel like one app",
        description: "The quotation and invoice pages now share the same logo, contact and address icons, payment card with a UPI QR, and terms cards. Wording follows your business (Event, Project, Appointment…), drafts are hidden from the client portal, and quotations there open with one tap.",
      },
      {
        icon: "ShieldCheck",
        title: "Cleaner inputs",
        description: "Social links must be real links for the right platform, account numbers accept digits only, and payment method is a dropdown. Finalized quotations keep their dates and values clearly readable, and your client\u2019s signature, name and acceptance time are kept as proof.",
      },
      {
        icon: "Sparkles",
        title: "Festive launch offer",
        description: "The pricing section on the landing page has a Navratri look, switching to Diwali, with launch prices shown against the regular ones.",
      },
      {
        icon: "Smartphone",
        title: "Small improvements",
        description: "Sort events by name or ID, your plan shows correctly in Preferences, Job Sheet and Add to Calendar match the other blue buttons, the reminder remove button is harder to tap by mistake, and the Update Now button is easier to read.",
      },
    ],
  },
  {
    version: "1.1.5",
    date: "2026-10-05",
    notes: [
      {
        icon: "BellRing",
        title: "Notification categories and working reminders",
        description: "Choose which notifications you want: events, payments, quotations, plan & billing. Reminders now follow your \u201cRemind me\u201d days and time, reach you as push even when the app is closed, and the Reminders bell on the Events page shows a red dot whenever something is listed (switch it off in Preferences).",
      },
      {
        icon: "Receipt",
        title: "Invoice creation from quotations fixed",
        description: "Creating an invoice from a quotation no longer fails or opens a blank invoice, and milestone invoices with a due date now work.",
      },
      {
        icon: "Smartphone",
        title: "Better previews and lists on phones",
        description: "Invoice and quotation previews now fit your screen and scroll smoothly. Long names in the Financial list end in \u2026 instead of being cut off. Preferences on desktop scrolls to the section you pick.",
      },
      {
        icon: "ListChecks",
        title: "Status tags that update themselves",
        description: "Events move from Upcoming to In Progress on their first date, and to Completed only once the dates have passed, the client has paid in full and every team member and service is paid. Event dots turn green on the same rule, and the owner\u2019s own share never holds them back. Statuses you set by hand are never changed.",
      },
      {
        icon: "BellRing",
        title: "Reminders from the moment you add an event",
        description: "Every event or project appears in Reminders as soon as it is added and stays until the client and all team and service dues are cleared. Tap the X on any reminder to remove it for good (you are asked first).",
      },
      {
        icon: "Receipt",
        title: "Misc income, and sharing from the Financial page",
        description: "Record misc money received as well as paid, and it counts in that financial year\u2019s totals. Share an invoice from any payment, or right after saving a misc entry. On mobile the row actions sit in a single three-dot menu.",
      },
      {
        icon: "Eye",
        title: "Client-facing options at the bottom of quotations",
        description: "Show or hide pricing and team names from one panel at the bottom of the quotation, at any time, even after it is finalized. The client link now shows the exact days you quoted for.",
      },
      {
        icon: "CalendarRange",
        title: "Client portal shows every day with its year",
        description: "Team and services are grouped by day, each as Day N with the full date including the year. Services follow the quotation: per day for day-wise quotations, one list for general ones.",
      },
      {
        icon: "Smartphone",
        title: "Faster saving and smoother mobile",
        description: "Saving payments and assignments is quicker. Number fields open the number keypad, the Team page stacks name above role on phones, Back no longer returns to the create screen after you save, the setup banner no longer flashes, and your custom event types always appear in Preferences.",
      },
    ],
  },
  {
    version: "1.1.4",
    date: "2026-10-01",
    notes: [
      {
        icon: "Smartphone",
        title: "The app updates only when you choose",
        description: "A new version never changes the app under you. When one is ready, a banner shows the version you're on with an Update now button (and an X to dismiss it). Tap Update now and this What's new sheet opens once it's done.",
      },
      {
        icon: "Link2",
        title: "Choose your own public profile URL",
        description: "Type the web address you want, see right away whether it's available or taken, and it locks permanently when you save. On mobile the full link is shown with Copy and Open buttons.",
      },
      {
        icon: "Receipt",
        title: "Set a final total on quotations and invoices",
        description: "Type the exact amount you want to charge, for example to match the contract value. The difference appears as a Round off / Adjustment line on the PDF and on the pages your client sees, and the total stays put when you add or remove items.",
      },
      {
        icon: "Share2",
        title: "Excel export that matches your books",
        description: "Data Export now gives a Main Summary plus one sheet per client with their details, transactions, team, services, notes and description. Pick a financial year, month, year, custom range or all time. Dates, currency and number format follow your preferences. The Events page, Financial page and Payment activity exports work the same way, and phones open the share sheet.",
      },
      {
        icon: "BellRing",
        title: "Private notifications that stay up to date",
        description: "Notifications, reminders and plan alerts are only for you and only for your workspace. If an event's dates change, its notification updates and is marked Rescheduled. Email notifications have been removed.",
      },
      {
        icon: "ListChecks",
        title: "Setup checklist you can bring back",
        description: "The setup checklist has a progress bar and uses wording for your kind of business. If you close it, a Complete setup button in Preferences next to Change Password brings it back.",
      },
      {
        icon: "CalendarDays",
        title: "Accepting a quotation no longer renames your event",
        description: "Your event or project keeps its name, type, venue, description and notes. Only the dates, contract value and client link follow the quotation.",
      },
      {
        icon: "Type",
        title: "Better Hindi and Gujarati",
        description: "Wording has been corrected across the app, and more screens now translate, including Team, Leads, Clients, Calendar and Rate Estimator.",
      },
      {
        icon: "Sparkles",
        title: "Smaller fixes",
        description: "New pages open at the top. The name you enter in setup now matches Preferences. Pro themes no longer show a crown if you're on Pro. The install tabs end after the last title. The AI assistant now uses a current Gemini model.",
      },
    ],
  },
  {
    version: "1.1.3",
    date: "2026-09-30",
    notes: [
      {
        icon: "GitBranch",
        title: "Revise quotations and invoices",
        description: "Client wants changes after you've sent or accepted a quotation? Tap Revise to make a new draft (Q-001-R2). Once you finalize it, the older version is cancelled and the link you already shared opens the new one. Invoices work the same way (until a payment is recorded).",
      },
      {
        icon: "CalendarDays",
        title: "Create Quotation from an event, filled day by day",
        description: "Team members now land on the dates they're working, services run across the event days, and add-ons and extras are included — with the total shown and linked to the event's contract value.",
      },
      {
        icon: "UserRoundPen",
        title: "Custom clients on invoices too",
        description: "A quotation made for a custom name now carries that name into its invoice, and you can enter a custom client directly on an invoice. Creating an invoice from an accepted quotation works again as well.",
      },
      {
        icon: "Percent",
        title: "GST on invoices works like quotations",
        description: "The GST option only appears when GST is enabled for your workspace, you pick CGST + SGST or IGST, and issuing is blocked until your GSTIN is set. Discount & GST now looks the same on quotations and invoices.",
      },
      {
        icon: "Landmark",
        title: "Invoice details load from your workspace",
        description: "Bank & UPI, social links (now with Twitter/X and extra links) and payment terms each have a Load from workspace button. The due date now follows the issue date and can't be set before it.",
      },
      {
        icon: "Receipt",
        title: "Invoice page matches the quotation page",
        description: "All actions now sit in one bar at the bottom, and the header shows the client, status tag and invoice number. Finalize and Issue Invoice are green.",
      },
      {
        icon: "Eye",
        title: "Cleaner invoice preview and portal",
        description: "The invoice preview no longer has a gap above its toolbar, and uses the same Print / Download PDF / Close buttons as the quotation preview. The public invoice footer no longer shows the copyright line.",
      },
      {
        icon: "FileText",
        title: "Quotation PDFs and client link, polished",
        description: "New quotations are valid for 3 days by default (and can't end on the quotation date). PDFs now use your real business, client, bank and social details, show your logo, use icons for phone, email and address, take payment milestones straight from the quotation, and keep long terms inside the page. Apply Package shows your currency symbol, and the client portal shows roles instead of names when names are hidden.",
      },
      {
        icon: "Printer",
        title: "Job sheet and PDF signing fixed",
        description: "The job sheet preview is sharp and scrolls, and Print now prints only the job sheet instead of the whole page. Signing a PDF is sharper and scrolls properly in the mobile sheet. The back button is gone from the client project portal.",
      },
      {
        icon: "ShieldCheck",
        title: "Passkeys now work across your devices",
        description: "A passkey saved in iCloud Keychain or Google Password Manager can now unlock the app on your other devices too, or from your phone via QR code. Passkeys you already saved keep working.",
      },
      {
        icon: "Crown",
        title: "Plans page shows all three Pro plans",
        description: "Monthly ₹219, 6 Months ₹1,099 and Yearly ₹1,999, with Yearly highlighted as Most Popular.",
      },
      {
        icon: "Mail",
        title: "Cleaner email and phone fields, faster onboarding",
        description: "Email fields across the app strip stray characters and check the address strictly, and phone fields accept international numbers and clean pasted ones. Onboarding sets up your workspace much faster, retries failed steps, and uses the same rounded fields as Sign in.",
      },
      {
        icon: "ListChecks",
        title: "Defaults now match your business type",
        description: "An architecture or interior workspace no longer gets photography leftovers like Album Printing, Photographer roles or Bride/Groom Side. Expense categories, roles, services and hints follow your category.",
      },
      {
        icon: "Smartphone",
        title: "Install steps for your phone",
        description: "The install prompt now detects Android or iPhone and shows the matching steps in a sheet. The same steps are on the App & Updates page.",
      },
      {
        icon: "WifiOff",
        title: "Offline banner on every screen, with Refresh",
        description: "The offline banner now also shows on login, onboarding and public pages, appears faster, and no longer reloads the page when you're back online. Notices about data that couldn't load now have a Refresh button, and the Something went wrong screens have a fresh look.",
      },
      {
        icon: "Share2",
        title: "Share Invoice preview and cleaner receipts",
        description: "Share Invoice shows a preview first and no longer pastes the image twice. Receipts include the reference and note when there are any and end with \"Invoice generated with Kramasha!\". Edit and Delete buttons on payment, team and service cards are less heavy.",
      },
      {
        icon: "Palette",
        title: "Look and feel updates",
        description: "A reworked pastel theme, toasts with a full border, a slimmer glassy bottom bar on mobile, quieter desktop scrollbars, tab menus that behave the same everywhere, rounder Preferences cards, a client icon in the event forms, clearer dashboard and events headings, a tidier mobile More menu, and an updated FAQ page.",
      },
    ],
  },
  {
    version: "1.1.2",
    date: "2026-09-29",
    notes: [
      {
        icon: "Hash",
        title: "Events & projects now get a permanent ID",
        description: "Each event/project now gets its own sequential ID per financial year (like 01-2026) instead of a random code — it's never reused, even if the event is deleted.",
      },
      {
        icon: "CalendarPlus",
        title: "Add to Calendar fixed on iOS",
        description: "Tapping Add to Calendar on iPhone/iPad now opens Apple's native calendar sheet again, instead of the generic share menu the Android fix had accidentally routed it through too.",
      },
      {
        icon: "WifiOff",
        title: "Offline banner, now actually reliable",
        description: "The \"You're offline\" banner now checks real connectivity instead of trusting your browser's often-wrong network status, shows up within seconds, and animates smoothly in and out instead of popping abruptly.",
      },
      {
        icon: "BellRing",
        title: "Push notifications, for real this time",
        description: "Enable, disable, and Send Test in Preferences → Notifications now control real push notifications on your device — and notification types only show once you've actually turned one on.",
      },
      {
        icon: "ShieldCheck",
        title: "App Lock and Passkey, fixed",
        description: "App Lock previously failed to save due to a missing setting on our end — that's fixed, and registering a Passkey now correctly turns App Lock on instead of silently doing nothing.",
      },
      {
        icon: "CalendarDays",
        title: "Your date format preference now applies everywhere",
        description: "The date style you choose in Preferences (like 31 Dec 2026) now actually applies across the app, instead of every page always showing the same style regardless of your setting.",
      },
      {
        icon: "Link2",
        title: "Client-facing links fixed",
        description: "Job sheet and client project portal links were failing to load — fixed. Their browser tab titles and the Client Portal's design are also cleaner now.",
      },
      {
        icon: "Users",
        title: "Team Calendar now shows services correctly",
        description: "Services assigned to an event now show up in the Team page's Calendar tab without extra setup, and Team & Services now sit side by side on desktop instead of stacked.",
      },
      {
        icon: "UserCog",
        title: "Fixed a crash when assigning team members",
        description: "Assigning or editing a team member who doesn't have a role set no longer fails with a database error.",
      },
    ],
  },
  {
    version: "1.1.1",
    date: "2026-09-28",
    notes: [
      {
        icon: "CalendarRange",
        title: "Events grouped by Today, Tomorrow, This Week & more",
        description: "Your events/projects list now groups into clear sections — Today, Tomorrow, This Week, This Month, Upcoming, and everything else — so you always know what's coming up first.",
      },
      {
        icon: "UserCog",
        title: "Fixed: editing a team member could lose their role",
        description: "If a member's role had since been marked inactive in Preferences, editing them showed a blank role field even though they still had one. Their current role now always shows, even if it's been deactivated.",
      },
      {
        icon: "Users",
        title: "Team availability, polished",
        description: "The Self tag in Team's Upcoming Bookings now matches the rest of the app, the Services section always shows (even when empty), and a stray dot next to upcoming events is gone.",
      },
      {
        icon: "BellRing",
        title: "Reminders now read like real sentences",
        description: "This week's upcoming events in the Events page reminders now show a full sentence with the date and any amount still pending, instead of just a bare dot and date.",
      },
      {
        icon: "ListChecks",
        title: "Leads page, easier to scan",
        description: "All dates now show in full instead of truncating, Source has its own colored badge like Priority, and each lead now shows its follow-up date with a circular edit/delete action.",
      },
      {
        icon: "Type",
        title: "Wording now matches your business type",
        description: "Date-selection screens on Events and Leads now say things like \"shoot day\" for photographers or \"site day\" for architects, instead of always saying \"shoot day\".",
      },
      {
        icon: "Sparkles",
        title: "Faster page loads, smarter titles",
        description: "Navigating between pages now shows a lighter loading indicator instead of the full splash screen, and every page sets its own browser tab title.",
      },
    ],
  },
  {
    version: "1.1.0",
    date: "2026-09-27",
    notes: [
      {
        icon: "KeyRound",
        title: "Forgot password, redesigned",
        description: "The reset-password screen now matches the Client and Team portal sign-in pages — same layout, buttons, and text, with a preview panel on the right on desktop.",
      },
      {
        icon: "CalendarClock",
        title: "Financial year label follows your dates",
        description: "The label shown while adding a financial year now reflects the actual months you pick, and a new year defaults to your Region Settings' financial year start month instead of always assuming April.",
      },
      {
        icon: "Sparkles",
        title: "See what's new after every update",
        description: "After Kramasha updates in the background, a short summary of what changed — like this one — opens automatically the next time you open the app.",
      },
      {
        icon: "Ban",
        title: "Void & delete confirmations, clearer",
        description: "The amount and date are now bold in the void and delete confirmation dialogs, so you can double-check exactly what you're about to affect.",
      },
      {
        icon: "BellRing",
        title: "Reminders now flag overdue payments",
        description: "The Reminders panel on the Events page now calls out clients who still owe money on finished events, includes any team or service payment still due for that same event, and flags dues sitting in other financial years.",
      },
    ],
  },
  {
    version: "1.0.0",
    date: "2026-09-25",
    notes: [
      {
        icon: "ListChecks",
        title: "Quotation category follows your business type",
        description: "Quotation category now correctly follows your workspace's business type instead of defaulting to Photography/Videography.",
      },
      {
        icon: "UserRoundPen",
        title: "Client name on the project portal",
        description: "The client project portal now shows the client's name.",
      },
      {
        icon: "UserCog",
        title: "Team roles and names shown consistently",
        description: "Team role and member name now display correctly and consistently on the client portal and quotation link.",
      },
      {
        icon: "Eye",
        title: "Hide Team Names, everywhere",
        description: "\"Hide Team Names\" now applies consistently everywhere and never sends the name to the browser when hidden.",
      },
      {
        icon: "Receipt",
        title: "New Invoices icon",
        description: "Invoices now use a rupee receipt icon in the sidebar and mobile menu.",
      },
      {
        icon: "WifiOff",
        title: "Install, offline and updates",
        description: "PWA install, offline shell, and update detection.",
      },
      {
        icon: "KeyRound",
        title: "Phone OTP sign-in",
        description: "Phone OTP architecture with provider configuration support.",
      },
      {
        icon: "Landmark",
        title: "Subscription payments",
        description: "Subscription payment gateway (Razorpay) integration.",
      },
      {
        icon: "FileText",
        title: "Excel / CSV export",
        description: "Export Events, Clients, Team, and Financial activity to Excel or CSV.",
      },
      {
        icon: "BellRing",
        title: "In-app notifications",
        description: "Notifications for event reminders and subscription expiry.",
      },
      {
        icon: "Sparkles",
        title: "Workspace logo and branded PDF",
        description: "Upload your workspace logo and get a branded quotation PDF.",
      },
    ],
  },
];

export function latestReleaseNotes() {
  return RELEASE_NOTES[0] || null;
}
