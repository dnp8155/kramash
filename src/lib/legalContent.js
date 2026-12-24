// The "Our story" section of the About page: an intro, the steps in order, and a closing note.
export const aboutStory = {
  intro: "Hi, I'm Krishna Shah. I'm a professional photographer, and I also have a background in computer engineering.",
  steps: [
    { when: "The beginning", text: "Kramasha began as **KSP Tools**, an app I built for myself. I used it every day in my own photography business to make quotations and invoices and to keep all my data in one place." },
    { when: "2023–24", text: "I turned it into a PWA so I could carry it on my phone." },
    { when: "The spark", text: "I told a few friends in the field about it, and many of them said, \"Make something like this for us too.\" If it was this useful for me, it could help others who run their work from notes, WhatsApp chats and spreadsheets." },
    { when: "Sharing the idea", text: "I shared the idea with my college friend Maharshi." },
    { when: "Today", text: "Our developer, Dipak, took it from there and built it into the Kramasha you see today." },
  ],
  outro: [
    "It isn't only for photographers. Anyone whose work runs on jobs, a team and payments can use it.",
    "I'm deeply thankful to everyone who has supported me along the way: family, friends, early users and everyone who believed in this idea. I hope Kramasha turns out to be genuinely useful for everyone in the creative field.",
    "*Jai Shree Krishna*",
    "**Kramasha is built by a small team: Krishna Shah, Maharshi, Dipak, Ekta and Yesha.**",
  ],
};

export const aboutContent = `## Kramasha (क्रमशः) means "one step at a time"

That's how we think a service business should run. Not scattered across WhatsApp groups and a few Excel sheets, but in order, in one place.

---

### Why we made it

Ask anyone who runs a studio or an events business what eats their time, and it's usually not the shoot or the event itself. It's everything around it. Who's confirmed for which day. Who hasn't been paid yet. Whether the quotation actually went out. Whether the advance came in. Whether the same person just got booked for two weddings on one date.

Most of us handle this with spreadsheets, chat groups and memory. That works for a while. Then a follow-up gets missed, or a payment slips through, and you spend an evening untangling it.

So we built one place for all of it: your events, team, quotations, invoices and payments, side by side.

We're not trying to change how you run your business. We'd just like you to stop carrying all of it in your head.

---

### Our story

<!--STORY-->

---

### How we try to build it

* **Your data stays yours.** Every workspace is kept separate. Other businesses can't see your events, clients or payments.
* **Easy to start.** Pick your kind of business and it sets up sensible defaults, so you're not staring at a blank screen. You don't need an accountant to use it.
* **Works on your phone.** Install it like an app on your phone or computer. If your internet drops, it tells you.
* **We listen.** We're building this together with real studios and event teams. If something feels clumsy or is missing, tell us. That's how we decide what to do next.

---

### Our ethics

#### What we do

* **Keep your data in India.** Our database is hosted in India, encrypted while it travels and while it's stored.
* **Let you take it with you.** You can download your clients, events and payments as a file at any time, on every plan. If your Pro plan ends, nothing is deleted: your data stays saved and you can still see it.
* **Tell you what goes where.** If you use the AI assistant, we tell you exactly what it reads and who processes it. It's optional.
* **Say it straight.** Your data is encrypted, but not end-to-end. The AI can get things wrong. We'd rather tell you than let you assume.

#### What we don't do

* **We never sell your data**, or your clients' data. Not to anyone.
* **No ads.** We never show ads, use no advertising cookies, and your data is never used for marketing. On our public website pages (not inside the app) we use Google Tag Manager to see how visitors use them, only to improve Kramasha.
* **We don't read your mailbox.** When you connect email, Kramasha can only send the emails you ask for.
* **We don't post for you.** A connected Instagram is only used to show your photos. We can't post, comment or message.
* **We don't message your clients behind your back.** A WhatsApp message only goes when you tap Send.
* **We don't train AI on your business.** Your data is not used to train any model of our own.
* **We never see your card.** Payments go through Razorpay, and your full card details never reach us.

#### Why we're proud of it

Kramasha started as a tool one photographer built for his own business, with his own clients' details in it. We hold it to the same standard: if we wouldn't want it done to our data, we don't do it to yours. Your clients trust you with their details, and you trust us with yours. We'd like to keep earning that.

---

### Who uses it

Anyone whose work runs on jobs, a team, and money coming in and going out: event managers, photographers and videographers, architects and interior designers, and freelancers like makeup artists, decorators, editors and drone operators.

Many of them work for each other too. A freelancer who runs their own business on Kramasha can see the jobs other businesses book them for right inside their own app, on their own calendar, with a heads-up if two bookings land on the same day.

---

### Say hello

Got a question, an idea, or something that annoyed you? Write to us at [contact@kramasha.com](mailto:contact@kramasha.com). We read everything, and we usually reply within a day or two.
`;

// FAQ lives in one place so the /faq page and the landing page always agree.
export { faqContent } from "@/constants/faqContent";

export const privacyPolicyContent = `* Effective Date: 11 October 2026 (public launch)
* Last Updated: 9 December 2026

---

### 1. Introduction

This Privacy Policy explains how Kramasha ("we", "us") collects, uses, stores, and protects information when you use our application ("Service").

This Policy applies to (a) information about you as a registered user of Kramasha, and (b) information about your clients and team members that you choose to enter into your Workspace. Section 8 explains how these two categories are treated differently.

---

### 2. Information We Collect

#### 2.1. Account & workspace information (collected directly from you)

* Name, email address, phone number
* Business/company name, business address, business phone number
* Profile photo / business logo, if uploaded
* Currency, timezone, and workspace preferences
* Login credentials (passwords are stored in encrypted/hashed form)
* If you use the form on our Contact page (signed in or not): your name, email, phone number (optional), the topic and your message. We use them only to reply to you.

#### 2.2. Business data you create in your Workspace

* Events/projects, dates, venues, and notes
* Team member records (names, roles, rates)
* Payment and financial records you enter, including records you bring in from a JSON or CSV file with Import & Export
* Quotations, agreements, and related documents
* GST/business registration details, if you enable GST features

#### 2.3. Your clients' information (entered by you)

* Client names, phone numbers, emails, and addresses that you add to events or quotations. See Section 8 for important detail on this category.

#### 2.4. Payment information

* Subscription payments are processed by our payment gateway, Razorpay. We share your name, email and phone number with Razorpay so it can take and confirm the payment, along with the plan you chose (for example Pro, 6 months) and internal reference numbers for your workspace and account, so each payment is matched to the right workspace. We receive confirmation of payment, the amount and a transaction reference; we do not receive or store your full card number, CVV, or UPI PIN. Razorpay handles your payment details under its own privacy policy. How billing, cancellation and refunds work is explained in our [Refund & Cancellation Policy](/refund-policy).
* We keep payment records (date, amount, plan and payment ID) for as long as our accounting and tax obligations require, even if you later delete your account.

#### 2.5. Automatically collected / device information

* Device type, browser, operating system
* App version, session/login timestamps
* Basic usage data (e.g., feature usage) for reliability and improvement purposes
* Local device storage used by the app (e.g., for offline functionality and preferences)

#### 2.6. Notification data

* If you enable push notifications (a Pro feature), we store a device token to deliver reminders. This token is used only for sending notifications you've opted into.

#### 2.7. Pictures and files kept on your device

* Pictures for quotations: Pictures you choose from your phone or computer for a quotation PDF are resized and kept only in your browser's storage on that device. They are not uploaded to our servers; the quotation saves just a short reference. They therefore won't appear if you create the PDF on a different device.
* Pictures from a web link: If you add a picture by web link, our server may fetch it once to prepare your PDF. We do not store it.
* Sign a PDF: This tool works in your browser. Your PDF and signature stay on your device unless you share the result yourself. If you choose to save a signature for next time, it is stored only in your browser on that device, and you can remove it at any time.

#### 2.8. Visitors to a business's My Profile page

Businesses using Kramasha can publish a public My Profile page, and can switch on an inquiry form on it. Visitors do not need an account.

* Inquiry form: if a visitor sends an inquiry, they provide their name, a phone number and/or email, optionally the type of work and preferred date or dates, and a message. This is saved as a lead in that business's Workspace, and the business is notified. It is shared only with that business. It is not used by Kramasha for marketing, and is not shown on the public page.
* Spam protection: to keep the form free of spam, the page runs a short background check and has a hidden field that people never see. The visitor's network (IP) address is looked at briefly to limit repeated submissions, is held only in temporary memory, and is not saved with the inquiry. Our hosting providers may keep standard technical logs.
* Videos and maps: a business can show YouTube or Vimeo videos and a Google Map on its page. These are loaded from those providers, who may collect information (such as the visitor's IP address) under their own privacy policies when the content is shown or played.

#### 2.8A. Reviews from a business's clients

A business using Kramasha can ask its clients for a review, from the client's portal, project page or progress (Track) page, or with a personal review link. Clients do not need an account.

* What is saved: a star rating from 1 to 5, any words the client chooses to add, and when the review was written and last edited. It is saved in that business's Workspace, linked to the client record the business already keeps.
* Who sees it: the business. It is shown on the business's public My Profile page, with the client's name, only if the business chooses to show it, and the review form tells the client this. Kramasha does not use reviews for marketing.
* Changing it: the client can edit their review at any time from the same page or link. To have a review hidden or removed, ask the business, or write to us at [contact@kramasha.com](mailto:contact@kramasha.com).

#### 2.9. Messaging your clients (WhatsApp and Gmail)

* WhatsApp: Kramasha fills in a message from your template and opens it in your own WhatsApp, and you choose whether to send it. We do not connect to your WhatsApp account, and we cannot see your chats or whether a message was delivered or read. We keep a note in your Workspace that you opened it.
* Gmail (Pro): if you connect Gmail, Google asks you to allow Kramasha to "send email on your behalf" (the gmail.send permission). It is the only Google permission we ask for. Kramasha can send an email from your address when you press Send, or when a scheduled or automatic message you switched on is due. It cannot read, search, list or delete anything in your mailbox. We receive your Gmail address and a secure token, which we store encrypted and use only to send those emails. The emails appear in your own Sent folder.
* Disconnecting: you can disconnect Gmail at any time in Preferences, and we then delete the token and ask Google to revoke it. You can also remove Kramasha's access from your Google Account under third-party access.
* Scheduled and automatic messages: while Gmail is disconnected, scheduled and automatic emails are not sent. We warn you before you disconnect if any are waiting. A WhatsApp message that is ready to send can be closed without sending, and its notification is then removed.
* Message history: for each message we keep a record in your Workspace: the client and event it relates to, the channel, the template, the text, the time and its status. Emails also include a tiny invisible image and tracked links so that you can see "Likely opened" and "Link clicked". Opening cannot be measured exactly (some email apps block or pre-load images), and the tracking is visible only to you.
* Kramasha's use and transfer of information received from Google APIs will adhere to the [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy), including the Limited Use requirements. We use Google user data only to send the emails you ask for, and we do not use it for advertising, sell it, or let people read it, except as needed to provide the feature, for security, or to follow the law.

#### 2.10. AI assistant

* What it is: the assistant (the robot icon at the top of the app) answers questions about your own Workspace and about how to use Kramasha. It can also prepare a lead, a booking, a client payment record or a reply to a client from what you type; it shows the details first and nothing is saved until you tap Confirm. It never sends messages or makes payments itself.
* What is sent: when you send it a message, our server reads the data of the Workspace you have open (clients, events, team members, assignments, payments, expenses, and their names, phone numbers, venues, dates and amounts) and sends your message, the last few messages of your chat and the part of that data it needs to Google's Gemini service to write the answer. Money totals are worked out by Kramasha first; the AI is only asked to put them into words. Do not type anything into the chat that you do not want processed this way, such as passwords or card numbers.
* Google's role: Google processes this to produce the answer under its own terms and privacy policy for the Gemini API. We do not use your Workspace data to train any AI model of our own.
* Your chat: your messages and the answers are saved for 30 days, so the conversation is still there when you return, and then deleted automatically. You can delete it earlier with the bin icon in the assistant. Only you can read your chat; the assistant of one Workspace never sees another Workspace's data.
* Limits and records: each person can send a limited number of messages per day. We keep a count of messages per day.
* Your choice: the assistant is optional. If you do not use it, nothing is sent to the AI and the rest of Kramasha works as usual.

#### 2.11. Instagram photos on your profile page (optional)

* What it is: if you choose, you can connect your Instagram so your latest photos appear on your public My Profile page. It is optional, and you can only connect it from your own Workspace as its owner.
* How you connect: you sign in through Facebook (Meta) and choose a Facebook Page and the Instagram Business or Creator account linked to it. Meta asks you to allow Kramasha to see your Pages and to read your Instagram profile and media (the instagram_basic, pages_show_list and pages_read_engagement permissions). We only read. Kramasha cannot post, comment, message, follow or change anything on your Instagram or Facebook, and we do not read your Instagram messages or your followers.
* What we receive and keep: your Instagram account ID and username, and a secure access token for your Page, which we store encrypted and use only to fetch your recent photos. We do not copy your photos to our servers. We fetch their links from Instagram, keep them in temporary memory for about 20 minutes so the page loads quickly, and show them on your page.
* Visitors: when a visitor opens your page, the photos load from Instagram's servers, so Instagram (Meta) may collect technical information such as the visitor's IP address under its own privacy policy. Each photo links back to your Instagram post.
* Disconnecting and deleting: you can disconnect Instagram at any time in My Profile, under Instagram. We then delete the saved connection and token straight away, and your photos stop showing. You can also remove Kramasha from your Facebook or Instagram settings under apps and websites. If you want us to delete any Instagram information we hold, disconnect it in My Profile, or email [contact@kramasha.com](mailto:contact@kramasha.com) from your sign-in address and we will delete it within 30 days. Closing your account deletes it too.
* We do not sell Instagram or Facebook data, use it for advertising, or share it with anyone, except the providers that run Kramasha, and only as needed to show your photos, for security, or to follow the law.

#### 2.12. Links you share with your clients and team

* What they show: when you share a quotation, invoice, client portal, job sheet or progress (Track) link, the person who opens it sees only what that link is for, such as the quotation, the invoice, their own events and payments, or the job sheet. Anyone who has the link can open it, so share it only with the right person.
* Track progress: the items and statuses on an event's Track tab are shown to your client only if you switch on "Share with client". Switch it off and the progress page stops showing them.
* Signing a quotation online: when a client signs, we save their drawn signature, the name they type and the time they signed, and show them to you on the quotation.
* Payment details: quotation and invoice links show the bank and payment details you add to that document (for INR, also a UPI QR code). The labels follow your workspace currency, and a PDF your client downloads follows your logo and watermark settings in Preferences.
* Your control: you can switch a link off at any time, and it then stops working. Your clients' details shown through these links are covered by Section 8.

#### 2.13. Your bookings in a team member's own Kramasha app (Work from others)

* What it is: if a member of your team also uses Kramasha, you can switch on "Their Kramasha app" on their team page. The work you book them for then shows inside their own Kramasha app, read-only, under Work from others and on their Availability Calendar.
* Their consent first: nothing is shown until that person, signed in with a verified email that matches the email on your Team page, accepts. They can hide it again at any time, and you can switch it off at any time. Changing the email on your Team page asks afresh.
* What they see: only what the Team Portal shows them: their own dates, role, venue, what you agreed to pay them and what you have paid, each payment you recorded to them (date, method, reference) with a receipt they can download, and any job sheet you shared with them. Their app also adds up their totals across every business that books them; each business's figures stay separate and no business sees another's. Never your clients' details, your prices to clients, or other team members.
* Reminders: they get a reminder the day before their bookings in their own app (and a push notification only if their own plan includes push and they left it on).
* On their Events page: their next three upcoming bookings (from you and any other business that books them) also show there (job name, venue, dates, role; no pay), unless they turn this off with "Show on Events page". That choice is saved to their own account so it is the same on all their devices.
* If you are the team member: the businesses that book you can see that you accepted and when.

#### 2.14. Refer & Earn

* What it is: each business gets an invite link and code. A new business that signs up with it gets 15 days of Pro free; the inviting business gets 15 days of Pro once the new business makes its first Pro payment.
* What the other side sees: anyone who opens an invite link sees the inviting business's name on the sign-up page. The inviting business sees the name of each business that joined with its link, the date it joined and whether it has upgraded, never its data, clients or payment details.
* What we keep: which business invited which, the date, whether the reward was given, and a one-way fingerprint of the network the invite was used from (never the address itself), for as long as both accounts exist, so each reward is given once and invites can't be misused.


---

### 3. How We Use Information

We use the information described above to:

* Provide, operate, and maintain the Service, including your Workspace and all features within your plan;
* Authenticate your account and enforce plan limits (Free/Pro);
* Process subscription payments and send billing-related communication;
* Send emails to your clients from your connected Gmail, and open WhatsApp messages, when you ask us to or when you have switched on an automatic or scheduled message;
* Show your latest Instagram photos on your public page, if you connect Instagram;
* Send you service-related notifications (e.g., reminders, if enabled) and, where you've consented, product updates;
* Respond to support requests;
* Maintain the security and integrity of the Service, including detecting misuse;
* Comply with applicable legal obligations.

> We never sell your personal information or your clients' information to third parties.

---

### 4. Where & How Data Is Stored

* 4.1. Application data is stored using secure cloud database infrastructure hosted in India. Data is encrypted in transit (TLS/HTTPS) and at rest, in line with standard industry security practices.
* 4.2. Access to your Workspace data is restricted to your authenticated account through database-level access controls, so that other Workspaces cannot access your data.

#### 4.3. Can Kramasha see my data?

Your data is encrypted safely while moving and sitting on our servers, but it is not end-to-end encrypted.

Why? Because core features like search, automatic calculations, PDFs, and customer support need our system to be able to read the data to work properly.

While our team technically *can* access data if absolutely necessary (like helping you fix a bug or answering a support ticket), we strictly limit this. We never view, use, or sell your business or client data for marketing or any other unrelated purpose.

---

### 5. Third-Party Tools We Use

To keep Kramasha running smoothly, we rely on a few trusted partners:

* Cloud Database & Hosting: Safely stores your workspace data on secure servers in India.
* Razorpay: Securely processes your Pro subscription payments (we never see your full card details!).
* Notification Providers: Helps us deliver reminders and updates.
* Google (Gemini AI): Only if you use the AI assistant. Your message and the Workspace data it needs are sent to Google to write the answer, as described in section 2.10.
* Google (Gmail): Only if you connect Gmail on the Pro plan. Google signs you in to approve the connection and delivers the emails you send. Google's own privacy policy applies to your Gmail account.
* Meta (Instagram and Facebook): Only if you connect Instagram on My Profile. Meta signs you in to approve the connection and supplies your recent photos, and its own privacy policy and terms apply. Visitors' browsers also load those photos from Instagram when your page is shown.
* WhatsApp: Only when you tap Send on a WhatsApp message. It is opened in your own WhatsApp, so it is handled by WhatsApp under its own terms.
* Google, YouTube and Vimeo: Only when a business shows a map or video on its My Profile page. They load the content directly for the visitor and have their own privacy policies.
* Google Tag Manager (website analytics): Only on our public website pages (home, Pricing, About, FAQ, Contact, our policies, sign-up and login), never inside the app, client or team portals, shared links, business profiles or embedded forms. It tells us how visitors find and use these pages (for example which pages are visited and where visitors come from), using cookies and device information such as browser type and approximate location. We use it for internal purposes only, to improve Kramasha. It is not used for advertising, and no Workspace data is sent to it.

*These partners are strictly bound by agreements to use your data only to help us run Kramasha, nothing else.*

---

### 6. Data Retention

* 6.1. We retain your account and Workspace data for as long as your account remains active.
* 6.2. Downgrade/expiry does not result in data deletion. If a Pro subscription lapses, your data remains stored; only the ability to create new records or use certain features beyond Free-plan limits is restricted (see Terms of Service, Section 5.6).
* 6.3. If you request account deletion, we will delete or anonymize your account and Workspace data within 30 days, except where we are required to retain certain records (e.g., billing/transaction records) for legal or accounting purposes.
* 6.4. If you delete your Workspace yourself (Preferences → Data Deletion → Factory Reset), its data is removed right away, and a Pro subscription attached to that Workspace ends with it. We keep only the payment records we are required to retain, as described above.

---

### 7. Your Rights

Subject to applicable law (including India's Digital Personal Data Protection Act, 2023), you have the right to:

* Access the personal data we hold about you;
* Take your data with you: download your clients, events and payments at any time as a JSON or CSV file from Import & Export in Preferences, on every plan;
* Request correction of inaccurate data;
* Request deletion of your account and associated data, subject to Section 6.3;
* Withdraw consent for optional features (e.g., notifications) at any time;
* Disconnect Gmail at any time from Preferences, which deletes the saved connection and revokes Kramasha's access;
* Disconnect Instagram at any time from My Profile, which deletes the saved connection, and ask us to delete any Instagram information we hold (see section 2.11);
* Nominate another person to exercise these rights for you if you die or become unable to do so;
* Raise a grievance with us, and if it is not resolved, complain to the Data Protection Board of India (or your local data protection authority, see Section 7A).

To exercise these rights, contact us at [contact@kramasha.com](mailto:contact@kramasha.com). We reply within 1–2 business days and resolve requests and grievances within 30 days.

#### 7.1. Grievance Officer

For privacy questions, requests or complaints, write to our Grievance Officer at [contact@kramasha.com](mailto:contact@kramasha.com) with the subject "Privacy". We acknowledge it within 2 business days and resolve it within 30 days.

---

### 7A. If You Are in the EU, UK or a Similar Region

If data protection laws such as the GDPR apply to you, this section also applies.

* Who we are: for your account information, Kramasha is the controller. For your clients' and team members' data that you enter, you are the controller and we process it on your behalf (see Section 8).
* Why we may use your data: to provide the Service you signed up for (contract); to keep it secure, prevent abuse and improve it (legitimate interests); for optional features such as notifications, Gmail, Instagram and the AI assistant (your consent, which you can withdraw at any time); and to meet legal and tax obligations.
* Where it goes: your data is stored in India. Some providers process it in other countries, for example Google for the AI assistant and Gmail. Where required, we rely on appropriate safeguards for these transfers.
* Your extra rights: besides Section 7, you can ask us to restrict how we use your data, object to uses based on legitimate interests, and receive your data in a portable format.
* Complaints: you can complain to your local data protection authority. We'd appreciate the chance to fix it first.

---

### 8. Your Clients' Data

You might store your own clients' details (like names, phone numbers, and payment history) in Kramasha as part of managing your events.

* You are in charge: You control your clients' data, and you're responsible for getting their permission to store it, keeping it accurate, and following local privacy laws (like India's DPDP Act, 2023).
* Our role: We simply store and process this data on your behalf to make the app work. We will never use your clients' info for marketing or contact them directly unless required by law.
* Exported files and imports: a file you download from Import & Export contains your clients' names and contact details and your payment records. It is saved on your own device and is no longer protected by Kramasha, so you are responsible for keeping it safe and for deleting it when you no longer need it. A file you import is read on your device and only the records in it are saved to your Workspace; we do not keep a copy of the file itself.
* Messages you send them: when you email or WhatsApp a client through Kramasha, you are the sender. You are responsible for having their permission to contact them, for sending only relevant messages (such as payment and event reminders), and for following laws on unsolicited messages. Automatic messages go out only if you switch them on, and you can turn them off at any time.
* Inquiries from your My Profile page: people who send an inquiry through your public page become leads in your Workspace, and the same applies to them. You decide how to use their details, which should only be to respond to what they asked, and you are responsible for keeping them safe and deleting them when no longer needed.
* Reviews from your clients: a review is your client's own words. Showing it on your My Profile page publishes it with their name, so show only reviews your clients wrote for you, and hide a review if the client asks you to.

---

### 9. Cookies & Local Storage

The Service uses browser local storage and, where applicable, cookies to keep you signed in, remember preferences (such as theme), keep items you choose to keep on your device (see Section 2.7), and support offline functionality as a Progressive Web App. On our public website pages only, Google Tag Manager may set analytics cookies to show us how those pages are used (see Section 5); these are for our internal use to improve the Service. We do not use third-party advertising cookies.

---

### 10. Children's Privacy

The Service is intended for business use by individuals aged 18 and above. We do not knowingly collect personal information from children. If you believe a child's information has been provided to us, contact us so we can remove it.

---

### 11. Data Security

We implement reasonable technical and organizational measures to protect your data, including encryption in transit and at rest, access controls scoped to your Workspace, and secure authentication. No method of transmission or storage is 100% secure, and we cannot guarantee absolute security.

In the event of a data breach affecting your personal information, we will notify you and/or the appropriate authority as required by applicable law.

---

### 12. Changes to This Policy

We may update this Privacy Policy from time to time. Material changes will be notified through the App or via email before they take effect.

---

### 13. Contact

For questions about your privacy or this policy, contact us at:

* Support Email: [contact@kramasha.com](mailto:contact@kramasha.com) (we reply within 1–2 business days)
* Contact page: [kramasha.com/contact](/contact)
* Registered Business Address: 1-2, Basement, Lad Apartment, V K Marg, Vadodara, Gujarat 390001
* Related: [Terms of Service](/terms) and [Refund & Cancellation Policy](/refund-policy)
`;

export const termsOfServiceContent = `* Effective Date: 11 October 2026 (public launch)
* Last Updated: 9 December 2026

---

### 1. Acceptance of Terms

These Terms of Service ("Terms") govern access to and use of Kramasha (the "Service", "App", "we", "us"), operated by Kramasha, having its registered office at 1-2, Basement, Lad Apartment, V K Marg, Vadodara, Gujarat 390001 ("Company").

By creating an account, accessing, or using the Service, you ("User", "you") agree to be bound by these Terms (including the Disclaimer in Section 12) and by our Privacy Policy, which is incorporated by reference. If you do not agree, do not use the Service.

If you are using the Service on behalf of a business, you confirm you have the authority to bind that business to these Terms, and "you" refers to that business as well as you individually.

---

### 2. Description of the Service

Kramasha is a workspace-based software-as-a-service application that helps event managers, photographers, videographers, architects, and similar service businesses manage events/projects, team assignments, payments, quotations, and related business records ("Workspace").

Each account operates within its own isolated Workspace. The Service is provided on an "as available" basis and features may be added, changed, or removed at our discretion, including differences between Free and Pro plans (see Section 5).

> Features marked "Beta": Some features (for example, translations into other languages, adding pictures to quotations from your device, and changing the text size of the app) are labelled Beta. They are still being improved and may not work perfectly, may be translated inaccurately, may not resize every part of the screen, or may change.

---

### 3. Eligibility & Account Registration

* 3.1. You must be at least 18 years old and legally capable of entering into a binding contract to use the Service.
* 3.2. You are responsible for providing accurate registration information (name, business name, phone, email) and for keeping your login credentials confidential. You are responsible for all activity that occurs under your account.
* 3.3. You must notify us promptly at [contact@kramasha.com](mailto:contact@kramasha.com) if you become aware of unauthorized access to your account.

---

### 4. Your Data & Content

* 4.1. Ownership: You retain all ownership rights to the data you enter into your Workspace — events, clients, team records, payments, quotations, and uploaded files ("Your Data"). We do not claim ownership of Your Data.
* 4.2. License to us: You grant us a limited license to host, store, process, and display Your Data solely for the purpose of operating and improving the Service. Your Data is encrypted in transit and at rest, but is not end-to-end encrypted; see our Privacy Policy, Section 4.3, for a clear explanation of what this means and how our access to your data is restricted in practice.
* 4.3. Responsibility for third-party (client) data: The Service allows you to store personal information about your own clients (names, phone numbers, addresses, payment history, etc.). You are solely responsible for:
  * Having a lawful basis and, where required, the consent of those individuals to store and process their data through the Service;
  * The accuracy of information you enter; and
  * Complying with applicable data protection law (including India's Digital Personal Data Protection Act, 2023) in respect of the personal data of your own clients that you choose to store in your Workspace.
  * *We act as a processor/service provider for this data; you act as the controller in relation to your own clients' information.*

* 4.4. You will not upload content that is unlawful, infringing, defamatory, or that you do not have the right to store.
* 4.5. My Profile page and inquiry form: The My Profile page is a public page that you choose to publish, and it shows whatever you put on it (text, videos, links, contact details, and so on).
  * You are responsible for everything you publish, and you confirm that you have the right to show it, including any videos, maps, links, client testimonials and the client reviews you choose to show (see Section 4.8).
  * Inquiries sent through the form are delivered to you as leads, and the personal data in them is covered by Section 4.3. Use it only to respond to the person who contacted you. Do not use it for unrelated marketing or share it without a lawful basis.
  * We use reasonable measures to stop spam and may refuse or limit messages that look automated or abusive. We do not guarantee that every inquiry will be delivered, so please do not rely on the form as your only way to be reached. Inquiries count toward your plan's lead limit, and when that limit is reached the form will stop accepting inquiries.
  * We may switch off a page or its inquiry form that breaks these Terms or the law, or is reported for abuse.
* 4.6. Import & Export: You may download Your Data (clients, events and payments) as a JSON or CSV file at any time, on every plan, and bring a file in from Import & Export in Preferences.
  * Before saving, the App shows what an import will add and skips records that already exist, but you are responsible for checking that preview and for the accuracy and lawful source of anything you import. Keep your own backup of a file before you change it.
  * An import follows the same plan limits as adding records by hand, so on the Free plan only as many events as your plan allows are added.
  * We do not promise that a file from another app or sheet will convert exactly. Payments you paid out are saved as expenses on the event, and records outside the supported layout (such as team members and services) are not imported.
  * A downloaded file holds your clients' personal data. Section 4.3 applies to it, and it is your responsibility to store and share it safely.
* 4.7. Links you share: You can share quotation, invoice, client portal, job sheet, progress (Track) and review links with your clients and team. Anyone who has a link can open it, so you are responsible for sending it to the right person and for what it shows. Track progress is shown to a client only when you switch on "Share with client". You can switch a link off at any time.
* 4.8. Client reviews: Your clients can rate your business and write a review from their portal, project page, Track page or a personal review link you send them. Each client has one review, which only they can change.
  * Reviews are private to you until you choose to show them on your My Profile page. When you show one, it appears with the client's name, and you are responsible for that choice.
  * Send a review link only to the client it belongs to: anyone with the link can write or change that client's review.
  * You must not write, edit, buy or arrange reviews in your clients' names, offer anything in return for only good reviews, or present reviews in a misleading way. Follow the laws on online reviews and advertising that apply to you.
  * We may hide or remove a review, or switch off reviews for a Workspace, if it is abusive, unlawful, fake, or reported to us with good reason.
* 4.9. Work from others: You can choose to show the work you book a team member for inside that person's own Kramasha app. It is shown only after they accept, only for the email on your Team page, and only their own dates, role, venue, pay, the payments you recorded to them (each with a receipt they can download) and shared job sheets. You are responsible for entering the right email and for what you book them for; either of you can switch it off at any time. If you are the team member, those bookings belong to the business that made them: you can view them but not change them, and they disappear when the business switches it off.

---

### 5. Subscription Plans, Billing & Renewal

* 5.1. Plans: The Service is offered on a Free plan and a paid Pro plan. Current Free/Pro feature and usage limits (events, team members, services, financial years, devices, exports, reminders, themes, and other features) are described within the App and may be updated from time to time; material reductions in Free-plan limits will be notified in advance where practicable.
* 5.2. Pro plan durations & pricing: Pro is available on Monthly, 6-Month, and Yearly billing cycles at the prices displayed in the App at the time of purchase. Prices are in Indian rupees (INR), and the checkout shows whether applicable taxes are included in the amount you pay. Before you pay, the checkout shows the plan you picked, the period it adds and the date your Pro will run until.
* 5.3. Payment: Payments are processed through our third-party payment gateway, Razorpay. We do not store your full card or payment credentials. By subscribing, you authorize the applicable charge for your selected plan. Payments can be made only from the latest version of the App: if a newer version is available, the App asks you to update it first, so the plans, prices and terms you see are current. Please also read our [Refund & Cancellation Policy](/refund-policy).
* 5.4. Renewal: Pro access is granted for the purchased period only. It does not renew automatically and we never charge you again on our own, so you buy a new period when you want to continue. A paid Pro period can be renewed during its last 15 days; the new period starts the day after your current one ends, so no days are lost. Before that, Your Plan shows until when Pro runs and the date renewal opens, and an earlier renewal is not accepted (nothing is charged). Pro given to you free (for example by us or as a launch offer) can be followed by a paid period at any time. If we ever introduce auto-renewing plans, we will tell you before you subscribe and explain how to cancel.

* 5.5. Cancellation & Refund Policy (also published on its own at [kramasha.com/refund-policy](/refund-policy)):
  * *Cancelling:* Your Pro plan is prepaid and does not renew by itself, so there is nothing to cancel and you will not be charged again. You keep Pro until the end of the period you have already paid for, after which your Workspace moves to the Free plan (see 5.6). To continue, simply buy a new period from Your Plan. If you want to end your account, see Section 11.
  * *Refunds:* Subscription fees are non-refundable once paid, including the unused part of a billing period. We do refund a duplicate payment, a payment that was debited but did not activate Pro on your Workspace, and any amount we are required by law to refund.
  * *How to request a refund:* Email [contact@kramasha.com](mailto:contact@kramasha.com) from the address you sign in with, with your business (Workspace) name, the date and amount of the payment, and the Razorpay payment ID or a screenshot. We reply within 1–2 business days.
  * *Timeline:* An approved refund is returned to your original payment method within 5–7 business days. Your bank or card issuer may take a few extra days to show it.
* 5.6. Downgrade & data retention: If your Pro subscription lapses or is not renewed, your Workspace automatically reverts to the Free plan. Your Data already stored will not be deleted as a result of downgrade. Where your existing data exceeds Free-plan limits, that data remains stored and viewable but you may be restricted from creating new records or exporting beyond Free-plan limits until you upgrade again. If you delete your Workspace, however, any Pro subscription of that Workspace is deleted with it (see 11.3).
* 5.7. Price changes: Prices may change over time. We may change subscription pricing for future billing cycles with reasonable prior notice. Each renewal is charged at the price shown on Your Plan at the time you renew, which may be different from what you paid before. Changes will not apply retroactively to an already-paid period.
* 5.8. Promotional & launch offers: From time to time we may offer promotional access or pricing, such as launch or festive prices, or a free period of Pro for selected users. Promotional terms are as shown when the offer is made. Promotional access ends on its stated end date, does not renew or charge automatically, and your Workspace then reverts to the Free plan as described in Section 5.6. We may change or withdraw promotions for future users at any time.
* 5.9. Messaging features: Sharing messages to WhatsApp with templates is available on every plan. Connecting your Gmail to send emails to clients, including scheduled and automatic emails, is a Pro feature. Emails are sent from your own Gmail account and count towards your Gmail's own sending limits. We may set reasonable daily limits. If your Pro plan ends, Gmail sending and automatic emails stop, your saved connection is kept so you can resume if you upgrade again, and you can disconnect it at any time.
* 5.10. AI assistant: The in-app AI assistant is an optional help feature, offered as it is and without a guarantee that its answers are complete or correct. It reads your Workspace data and the Kramasha help to explain figures and features. It can also prepare a lead, a booking, a client payment or a reply from what you type; nothing is saved until you check it and tap Confirm, and you are responsible for what you confirm or send. AI can make mistakes, misread a question or give an out-of-date answer. Always check money amounts, dues and dates on the Financial, Clients and Events pages before you rely on them, pay someone, or tell a client. Its answers are not financial, accounting, tax or legal advice, and Kramasha is not responsible for decisions made only on what the assistant said. By using it you accept these terms; each person has a daily message limit; do not use it to try to get it to ignore its rules, to reach other people's data, or for anything unrelated to your business in Kramasha. Chats are saved for 30 days and your Workspace data is processed by Google as described in the Privacy Policy (section 2.10). We may change, limit or stop the assistant at any time.
* 5.11. Instagram photos: You may connect your own Instagram Business or Creator account, linked to a Facebook Page, to show your latest photos on your public My Profile page. You must own or be authorised to manage the account and the photos, and you are responsible for what they show. Kramasha only reads your photos, never posts or changes anything, and the feature depends on Meta's service and terms, so it may change or stop working if Meta changes or limits access. You can disconnect it at any time in My Profile.
* 5.12. Refer & Earn: A business that signs up with another business's invite link gets 15 days of Pro free, once per person, within 7 days of creating their Kramasha account, if the business has never had Pro before; deleting a business and starting again does not give a new invite. The inviting business gets 15 days of Pro when that business makes its first Pro payment, for up to 10 rewards in total; the days are added after its current Pro ends, or start that day if it isn't on Pro. A business can invite once it has at least one booking, one client and one team member other than itself. Your own link can't be used for your own businesses (including ones with the same phone or email), one link can be used by up to 25 new businesses in 30 days, and only 2 new businesses can join with an invite from the same device or network in 30 days. Referral days have no cash value and can't be exchanged or transferred. We may hold back or remove days gained through fake accounts or misuse, and we may change or end the programme for future invites at any time.


---

### 6. Optional GST Features

Where you enable GST-related settings in your Workspace, the Service will display GST fields and perform tax calculations based on the rates and details you configure. You are responsible for verifying that the GST information, rates, and calculations you configure and issue to your clients are accurate and compliant with applicable tax law. *The Service is not a substitute for advice from a qualified chartered accountant or tax professional.*

---

### 7. Acceptable Use

You agree not to:

* Use the Service for any unlawful purpose or in violation of these Terms;
* Attempt to gain unauthorized access to another Workspace or any part of the Service's infrastructure;
* Reverse-engineer, decompile, disassemble, or attempt to extract the source code, data structures, algorithms or internal logic of the Service (including its apps, web pages and server functions), except to the extent applicable law expressly permits it despite this restriction;
* Copy, clone, imitate or recreate the Service or any substantial part of it — including its design, screens, layouts, workflows, features, text, help content, illustrations or branding — to build, offer or promote a similar or competing product, whether by hand, with code generators, with artificial-intelligence (AI) tools, or by any other means;
* Feed the Service's screens, text, documents, code or design into AI or machine-learning tools for the purpose of reproducing or recreating it, or use any part of it to train, fine-tune or benchmark an AI model, without our prior written permission;
* Scrape, crawl, mirror, frame or bulk-download the Service or its content using bots, scripts or other automated means, other than ordinary search-engine indexing of our public pages;
* Use the Service to store or transmit malware or to interfere with the Service's operation;
* Resell or white-label the Service without our prior written authorization;
* Use the messaging features (WhatsApp sharing, Gmail sending, scheduled or automatic messages) to send spam, unsolicited bulk or promotional messages, or anything misleading, abusive or unlawful, or to message anyone who has asked you to stop. You are the sender of every message and are responsible for its content and for following the law and the terms of Google and WhatsApp. We may limit or suspend sending if it is misused;
* Use a My Profile page or its inquiry form to publish misleading, unlawful or infringing content, to send spam, or to collect other people's details for purposes they have not agreed to;
* Choose a My Profile web address that uses the name or trademark of another company or person, or the Kramasha name, or that could make visitors think the page belongs to someone else. The App blocks well-known names when you choose an address, and we may change or remove an address that breaks this rule.

---

### 8. Devices & Sessions

Access to the Service on multiple simultaneous devices/sessions is governed by your subscription plan's limits, as displayed in the App. We may sign out a session to enforce these limits.

---

### 9. Intellectual Property

* 9.1. Ownership: The Service — including its software and source code, server functions, databases and their structure, user interface, screens, layouts, workflows, features, text, help and FAQ content, documents and templates, illustrations, the Kramasha name, logo and other brand assets, and the website (all excluding Your Data) — is owned by Kramasha and protected by applicable intellectual property laws, including the Copyright Act, 1957, the Trade Marks Act, 1999 and the Information Technology Act, 2000 of India, and by international treaties.
* 9.2. Limited licence: We give you a personal, non-exclusive, non-transferable, revocable right to use the Service for your own business, as these Terms allow. Nothing in these Terms transfers ownership of any part of the Service to you or grants you any right to our trademarks, logos or brand assets except as necessary to use the Service as intended. All rights not expressly granted are reserved.
* 9.3. No copying or recreating: Copying, reproducing, imitating or recreating the Service or any substantial part of it, by any means — including by hand, by reverse engineering, with code or design generators, or with artificial-intelligence (AI) tools — without our prior written permission is not allowed and may infringe our rights under the laws mentioned above. This includes using screenshots, recordings, text or code from the Service as input to AI tools to rebuild it.
* 9.4. Enforcement: If we believe these rights are being infringed, we may suspend or close the accounts involved and take the legal action available to us, including seeking an injunction (a court order to stop) and damages.
* 9.5. Your Data stays yours: This section never limits your rights in Your Data (see Section 4), and you can export it at any time.

---

### 10. Third-Party Services

The Service relies on third-party infrastructure providers, including cloud database hosting located in India, application hosting, and Razorpay for payment processing, and may use other providers for notifications, email, or messaging. Your use of the Service is also subject to the applicable terms of these providers where relevant. Where you connect Gmail, Google's terms and the Google API Services User Data Policy also apply, where you connect Instagram, Meta's terms and policies also apply, and where you open a message in WhatsApp, WhatsApp's terms apply. We are not responsible for outages or issues caused by third-party providers, though we will make reasonable efforts to maintain service continuity.

---

### 11. Termination

* 11.1. You may stop using the Service and/or request account deletion at any time by contacting [contact@kramasha.com](mailto:contact@kramasha.com).
* 11.2. We may suspend or terminate your access if you materially breach these Terms, engage in unlawful activity, or if required by law, with notice where practicable. While a Workspace is suspended it is read-only: you can still view and export Your Data and contact support, but you cannot add or change records, and your public page and links stop taking new inquiries or quotation signatures.
* 11.3. Deleting your Workspace: The Factory Reset (Delete Workspace) option in Preferences permanently deletes your whole Workspace and its data. Any Pro subscription attached to that Workspace is deleted with it: the remaining Pro period ends immediately, cannot be restored, and cannot be moved to another Workspace. As set out in 5.5, fees already paid are non-refundable, including the unused part of the period.
* 11.4. Before you close your account or delete your Workspace, download a copy of Your Data from Import & Export in Preferences. Once an account or Workspace is deleted we may not be able to recover it.
* 11.5. On termination, provisions relating to intellectual property, disclaimers, limitation of liability, and governing law survive.

---

### 12. Disclaimer of Warranties

The Service is provided "as is" and "as available" without warranties of any kind, whether express or implied, including implied warranties of merchantability, fitness for a particular purpose, or non-infringement. We do not warrant that the Service will be uninterrupted, error-free, or completely secure.

* Financial and tax figures: totals, dues, profit, reports, GST amounts and invoices are worked out from the details you enter. Check them before you rely on them, and they are not a substitute for advice from a chartered accountant or tax professional (see also Section 6).
* Reminders and notifications: we try to deliver them on time, but delivery depends on your device, its settings and third-party services, so do not rely on them as your only reminder.
* Holidays and festivals shown on the calendar are for information only and may be incomplete or differ in your region.
* Client reviews: reviews are written by a business's own clients. Kramasha does not check, verify or endorse them, and is not responsible for what they say or for a business's choice of which reviews to show.

---

### 13. Limitation of Liability

We work hard to keep Kramasha running smoothly, but software can occasionally experience unexpected issues or downtime. To the maximum extent permitted by law, Kramasha won't be responsible for indirect losses, lost profits, or data loss arising from your use of the Service.

If something does go wrong, our maximum financial liability to you for any claims will not exceed the total amount you paid us for your subscription in the 12 months leading up to the claim.

---

### 14. Indemnification

You agree to indemnify and hold Kramasha harmless from any claims, damages, or expenses (including reasonable legal fees) arising from your breach of these Terms, your misuse of the Service, or Your Data, including any claim brought by a third party (e.g., your own client) relating to data you stored about them.

---

### 15. Governing Law & Dispute Resolution

These Terms are governed by the laws of India. Subject to applicable consumer protection law, any dispute arising out of or relating to these Terms shall be subject to the exclusive jurisdiction of the courts at Vadodara, Gujarat.

---

### 16. Changes to These Terms

We may update these Terms from time to time. Material changes will be notified through the App or via email before they take effect. Continued use of the Service after changes take effect constitutes acceptance of the revised Terms.

---

### 17. Contact

For questions about these Terms, contact us at:

* Support Email: [contact@kramasha.com](mailto:contact@kramasha.com) (we reply within 1–2 business days)
* Contact page: [kramasha.com/contact](/contact)
* Registered Business Address: 1-2, Basement, Lad Apartment, V K Marg, Vadodara, Gujarat 390001
* Related: [Privacy Policy](/privacy) and [Refund & Cancellation Policy](/refund-policy)
`;
export const contactContent = `# Contact us

## We read every message

Questions about your account, a billing or data request, something that isn't working, or an idea: write to us and a real person will reply.

---

### Email

[contact@kramasha.com](mailto:contact@kramasha.com)

### Reply time

We reply within 1–2 business days.

### Registered business address

1-2, Basement, Lad Apartment, V K Marg, Vadodara, Gujarat 390001

---

### To help us reply faster

* Write from the email address you sign in with.
* Tell us briefly what you need, and include your business (workspace) name.
* For account deletion or data requests, write from the registered email so we can confirm it is you.

You can also read our [Privacy Policy](/privacy), [Terms of Service](/terms) and [Refund & Cancellation Policy](/refund-policy).
`;

export const refundPolicyContent = `*Last updated: 28 November 2026*

This page explains how paying for Kramasha Pro works, how to cancel, and when we refund. It is part of our [Terms of Service](/terms) (Section 5).

---

### 1. How Pro is billed

* Pro is sold for a fixed period: Monthly, 6 Months or Yearly. The price in Indian rupees (INR) is shown on the Your Plan page before you pay.
* Each purchase is a single payment for that period. Pro does not renew automatically and we never charge you again on our own.
* A paid Pro period can be renewed in its last 15 days. The new period starts after the current one ends, so no days are lost. An earlier renewal is not accepted and nothing is charged. Pro given to you free (by us or as a launch offer) can be followed by a paid period at any time.
* Prices may change over time. A renewal is charged at the price shown on Your Plan when you renew.
* Payments are taken online through Razorpay, by card, UPI, net banking or wallet, whichever Razorpay offers you at checkout. We never see or store your full card number, CVV or UPI PIN.
* The checkout shows Kramasha, the plan you picked and the date your Pro will run until, before you pay.
* Payments are made only from the latest version of the app. If a newer version is available, Your Plan asks you to update first; it takes a few seconds and nothing is charged until you pay.

### 2. Delivery

Kramasha is an online service, so nothing is shipped. Pro is switched on for your workspace as soon as your payment is confirmed, usually within a minute, and you will see the new end date on Your Plan. If Pro has not appeared within 30 minutes of a successful payment, write to us (section 5) and we will fix it or refund you.

### 3. Cancelling

Because Pro is prepaid and does not renew, there is nothing to cancel. You keep Pro until the end of the period you paid for. After that your workspace moves to the Free plan and none of your data is deleted. To close your account, see Section 11 of the [Terms](/terms).

If you delete your workspace (Preferences → Data Deletion → Factory Reset), your Pro subscription is deleted with it. The rest of the paid period ends at once, cannot be restored or moved to another workspace, and, as above, is not refunded.

### 4. Refunds

Fees are non-refundable once paid, including the unused part of a billing period. We do refund:

* a duplicate payment for the same period;
* a payment that was debited from you but did not activate Pro on your workspace;
* any amount we are required by law to refund.

If a payment fails and the money is deducted from your account, the amount is normally returned by your bank or Razorpay automatically within 5–7 business days. If it is not, write to us and we will help.

### 5. How to ask for a refund

Email [contact@kramasha.com](mailto:contact@kramasha.com) from the address you sign in with, and include:

* your business (workspace) name;
* the date and amount of the payment;
* the Razorpay payment ID, or a screenshot of the payment.

We reply within 1–2 business days. An approved refund goes back to your original payment method within 5–7 business days. Your bank or card issuer may take a few extra days to show it.

---

Questions about this policy? See our [Contact page](/contact).

Registered Business Address: 1-2, Basement, Lad Apartment, V K Marg, Vadodara, Gujarat 390001
`;
