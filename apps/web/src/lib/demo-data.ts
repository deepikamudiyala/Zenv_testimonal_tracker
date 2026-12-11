// SAMPLE DATA for showcasing the dashboard until real data exists.
// Replace these with API calls (see src/lib/api.ts) when the backend has real entries.

const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();

export type Testimonial = {
  id: string;
  name: string;
  role: string;
  rating: number;
  quote: string;
  status: "approved" | "pending";
  date: string;
};

export type Referral = {
  id: string;
  referrer: string;
  referred: string;
  channel: "WhatsApp" | "LinkedIn" | "College group" | "Email" | "Instagram";
  status: "shared" | "signed_up" | "converted";
  date: string;
};

export type LinkedInPost = {
  id: string;
  author: string;
  headline: string;
  text: string;
  date: string;
  impressions: number;
  reactions: number;
  comments: number;
  reposts: number;
};

export const testimonials: Testimonial[] = [
  { id: "t1", name: "Ananya Reddy", role: "Pilot user · CSE", rating: 5, status: "approved", date: daysAgo(1),
    quote: "Onboarding took one afternoon. Tracking my referrals finally feels organised instead of scattered across chats." },
  { id: "t2", name: "Rahul Varma", role: "Pilot user · IT", rating: 5, status: "approved", date: daysAgo(3),
    quote: "The dashboard shows exactly who joined through my link. Seeing the numbers go up is really motivating." },
  { id: "t3", name: "Sneha Kapoor", role: "Pilot user · ECE", rating: 4, status: "pending", date: daysAgo(5),
    quote: "Clean and simple. A mobile app would be great next, but the website already works well on my phone." },
  { id: "t4", name: "Karthik Nair", role: "Pilot user · AI & DS", rating: 5, status: "approved", date: daysAgo(9),
    quote: "Approving testimonials in one click saves our team a lot of back and forth." },
  { id: "t5", name: "Fatima Sheikh", role: "Pilot user · MECH", rating: 4, status: "approved", date: daysAgo(14),
    quote: "Setting up my profile and referral link took less than two minutes." },
  { id: "t6", name: "Arjun Mehta", role: "Pilot user · CSE", rating: 3, status: "pending", date: daysAgo(18),
    quote: "Good start. Weekly reports would be useful, not just monthly ones." },
  { id: "t7", name: "Priya Iyer", role: "Pilot user · IT", rating: 5, status: "approved", date: daysAgo(26),
    quote: "LinkedIn posts, referrals and testimonials in one place is exactly what our pilot needed." },
  { id: "t8", name: "Vikram Rao", role: "Pilot user · EEE", rating: 4, status: "approved", date: daysAgo(40),
    quote: "Email OTP login is smooth, with no passwords to forget." },
];

export const referrals: Referral[] = [
  { id: "r1", referrer: "Rahul Varma", referred: "Divya S.", channel: "WhatsApp", status: "converted", date: daysAgo(1) },
  { id: "r2", referrer: "Ananya Reddy", referred: "Mohit K.", channel: "College group", status: "signed_up", date: daysAgo(2) },
  { id: "r3", referrer: "Rahul Varma", referred: "Lakshmi P.", channel: "LinkedIn", status: "converted", date: daysAgo(4) },
  { id: "r4", referrer: "Priya Iyer", referred: "Sameer A.", channel: "Instagram", status: "shared", date: daysAgo(6) },
  { id: "r5", referrer: "Karthik Nair", referred: "Neha J.", channel: "WhatsApp", status: "converted", date: daysAgo(8) },
  { id: "r6", referrer: "Ananya Reddy", referred: "Tarun B.", channel: "Email", status: "converted", date: daysAgo(11) },
  { id: "r7", referrer: "Rahul Varma", referred: "Kavya M.", channel: "WhatsApp", status: "signed_up", date: daysAgo(13) },
  { id: "r8", referrer: "Sneha Kapoor", referred: "Irfan Q.", channel: "College group", status: "shared", date: daysAgo(17) },
  { id: "r9", referrer: "Priya Iyer", referred: "Rohit G.", channel: "LinkedIn", status: "converted", date: daysAgo(21) },
  { id: "r10", referrer: "Karthik Nair", referred: "Pooja T.", channel: "WhatsApp", status: "signed_up", date: daysAgo(27) },
  { id: "r11", referrer: "Ananya Reddy", referred: "Harsha V.", channel: "College group", status: "converted", date: daysAgo(33) },
  { id: "r12", referrer: "Vikram Rao", referred: "Meghana R.", channel: "Instagram", status: "shared", date: daysAgo(45) },
];

export const linkedinPosts: LinkedInPost[] = [
  { id: "l1", author: "Ananya Reddy", headline: "CSE Student · Pilot user", date: daysAgo(2),
    impressions: 2140, reactions: 186, comments: 24, reposts: 9,
    text: "Excited to be part of the ZenCube pilot! 🚀 In two weeks I've referred 4 friends and we're all tracking our progress on one dashboard. #pilotprogram #students" },
  { id: "l2", author: "Rahul Varma", headline: "IT Student · Pilot user", date: daysAgo(6),
    impressions: 1580, reactions: 132, comments: 17, reposts: 6,
    text: "Week 3 of the pilot: our referrals doubled after we started sharing in college groups. Small habits, big results." },
  { id: "l3", author: "Priya Iyer", headline: "IT Student · Pilot user", date: daysAgo(12),
    impressions: 960, reactions: 74, comments: 11, reposts: 3,
    text: "Collected my first testimonials this week. Hearing what users actually think is the best feedback loop. 💬" },
  { id: "l4", author: "Karthik Nair", headline: "AI & DS Student · Pilot user", date: daysAgo(20),
    impressions: 720, reactions: 58, comments: 8, reposts: 2,
    text: "Sharing what I learned from running referrals in a student pilot: be specific, follow up, and celebrate every sign-up." },
  { id: "l5", author: "Sneha Kapoor", headline: "ECE Student · Pilot user", date: daysAgo(31),
    impressions: 430, reactions: 35, comments: 5, reposts: 1,
    text: "Just joined the ZenCube pilot program. Looking forward to tracking referrals and testimonials with my team!" },
];

// Monthly totals for the last 6 months (oldest → newest)
export const monthly = {
  testimonials: [1, 2, 2, 3, 4, 5],
  referrals: [2, 3, 5, 4, 7, 9],
  linkedin: [1, 1, 2, 3, 3, 4],
  impressions: [820, 1340, 1900, 2650, 3400, 4870],
};

export function lastMonthLabels(n = 6) {
  const now = new Date();
  return Array.from({ length: n }, (_, i) =>
    new Date(now.getFullYear(), now.getMonth() - (n - 1 - i), 1).toLocaleDateString("en-IN", { month: "short" }),
  );
}
