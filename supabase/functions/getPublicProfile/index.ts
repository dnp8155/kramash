import { withCors } from "../_shared/cors.ts";
// getPublicProfile — Public workspace profile by slug.
// Returns only what the owner chose to show: hidden contact details (phone, email, address, website, social
// links) are left out here on the server, not just hidden by the page, so they can't be read from the response.
import { supabaseAdmin } from "../_shared/supabaseClient.ts";
import { safeJson } from "../_shared/helpers.ts";
import { isEmbedAllowed } from "../_shared/embedOrigin.ts";
import { getInstagramPhotos } from "../_shared/instagram.ts";

Deno.serve(withCors(async (req) => {
  try {
    let slug = null;
    let workspaceId = null;
    let embed: any = null;
    try {
      const body = await req.json().catch(() => ({}));
      slug = body?.slug;
      workspaceId = body?.workspace_id;
      embed = body?.embed && typeof body.embed === "object" ? body.embed : null;
    } catch {}
    if (!slug) {
      const url = new URL(req.url);
      slug = url.searchParams.get("slug");
    }
    slug = String(slug || "").trim().slice(0, 60);
    // The client and team portals know the workspace, not its link, so they can ask by workspace id instead.
    workspaceId = /^[0-9a-f-]{36}$/i.test(String(workspaceId || "")) ? String(workspaceId) : "";
    if (!slug && !workspaceId) return Response.json({ error: "slug is required" }, { status: 400 });

    const filtered = supabaseAdmin
      .from("workspaces")
      .select("id, public_profile_slug, name, tagline, logo, business_category, business_type, custom_business_type, custom_work_label_singular, custom_work_label_plural, public_profile_about, public_profile_enabled, address, city, state, country, phone, email, website, display_preferences, plan_status");
    const { data: workspaces } = await (slug ? filtered.eq("public_profile_slug", slug) : filtered.eq("id", workspaceId))
      .order("created_at", { ascending: false })
      .limit(1);

    const workspace = workspaces?.[0];
    if (!workspace || !workspace.public_profile_enabled) {
      return Response.json({ error: "Profile not found or not published" }, { status: 404 });
    }

    const dp = safeJson(workspace.display_preferences) || {};

    // The embedded inquiry form asks with the pages it sits in. It is shown only on the business's own website, so
    // for any other site nothing about the business is returned. embed_allowed: true also tells the page that this
    // server knows the rule (an older server would not say it, and the page then refuses to show the form).
    if (embed) {
      // The app's own address (the browser's Origin header) may show its own form: the preview in My Profile.
      if (!isEmbedAllowed(workspace.website, embed.framed === true, embed.ancestors, "", req.headers.get("origin"))) {
        return Response.json({ v: 2, embed_allowed: false });
      }
    }

    const visibility = {
      phone: dp.public_show_phone !== false,
      email: dp.public_show_email !== false,
      address: dp.public_show_address !== false,
      website: dp.public_show_website !== false,
      social: dp.public_show_social !== false,
    };

    const social_links = visibility.social ? {
      instagram: dp.social_instagram || "",
      youtube: dp.social_youtube || "",
      website: visibility.website ? (workspace.website || "") : "",
      twitter: dp.social_twitter || dp.social_portfolio || "",
      extra: Array.isArray(dp.social_extra) ? dp.social_extra.slice(0, 2) : [],
    } : { instagram: "", youtube: "", website: "", twitter: "", extra: [] };

    // Latest photos for an Instagram section the owner added and left visible (never fails the page).
    let instagram: any = null;
    const igSection = Array.isArray(dp.public_sections) ? dp.public_sections.find((s: any) => s?.type === "instagram" && s.visible !== false) : null;
    if (igSection) {
      const { username, photos } = await getInstagramPhotos(workspace.id);
      const count = Math.min(12, Math.max(1, Number(igSection.items?.[0]?.count) || 6));
      if (photos.length) instagram = { username, photos: photos.slice(0, count) };
    }

    // Counts only for the stats the owner switched on (the database function enforces that).
    let stats = null;
    try {
      const { data: s } = await supabaseAdmin.rpc("get_public_profile_stats", { p_slug: workspace.public_profile_slug });
      stats = s || null;
    } catch { /* stats are optional */ }

    // "Client rating" in Your numbers (off by default): the average of ALL the ratings the owner chose to show on
    // the profile (not just the latest 12 listed under Testimonials), with how many there are.
    if (!embed && dp.public_show_stat_rating === true) {
      try {
        const { data: rated } = await supabaseAdmin.from("clients").select("review_rating")
          .eq("workspace_id", workspace.id).eq("review_on_profile", true).not("review_rating", "is", null).limit(5000);
        const vals = (rated || []).map((r: any) => Number(r.review_rating)).filter((n: number) => n >= 1 && n <= 5);
        if (vals.length) {
          const avg = vals.reduce((a: number, b: number) => a + b, 0) / vals.length;
          stats = { ...(stats || {}), rating: Math.round(avg * 10) / 10, rating_count: vals.length };
        }
      } catch { /* the rating is optional */ }
    }

    // Client ratings the owner picked to show (Client Details / My Profile). Shown with the Testimonials section.
    // Optional: before migration 0077 the columns do not exist and the list is simply empty.
    // Not sent at all when the owner hid the (first) Testimonials section: hidden there means hidden everywhere.
    let reviews: any[] = [];
    const testimonials = Array.isArray(dp.public_sections) ? dp.public_sections.find((s: any) => s?.type === "testimonials") : null;
    if (!embed && (!testimonials || testimonials.visible !== false)) {
      try {
        const { data: rows, error } = await supabaseAdmin.from("clients")
          .select("name, review_rating, review_text")
          .eq("workspace_id", workspace.id).eq("review_on_profile", true).not("review_rating", "is", null)
          .order("review_updated_at", { ascending: false }).limit(12);
        if (!error && rows?.length) {
          reviews = rows.map((r: any) => ({
            name: r.name || "", rating: Number(r.review_rating) || 0,
            review: String(r.review_text || "").slice(0, 1000),
          }));
        }
      } catch { /* reviews are optional */ }
    }

    return Response.json({
      v: 2,
      ...(embed ? { embed_allowed: true } : {}),
      stats,
      instagram,
      workspace: {
        slug: workspace.public_profile_slug,
        name: workspace.name, tagline: workspace.tagline || "", logo: workspace.logo || "",
        business_category: workspace.business_category || "", business_type: workspace.business_type || "",
        custom_business_type: workspace.custom_business_type || "",
        custom_work_label_singular: workspace.custom_work_label_singular || "",
        custom_work_label_plural: workspace.custom_work_label_plural || "",
        about: workspace.public_profile_about || "",
        address: visibility.address ? (workspace.address || "") : "",
        city: visibility.address ? (workspace.city || "") : "",
        state: visibility.address ? (workspace.state || "") : "",
        country: visibility.address ? (workspace.country || "") : "",
        phone: visibility.phone ? (workspace.phone || "") : "",
        email: visibility.email ? (workspace.email || "") : "",
        website: visibility.website ? (workspace.website || "") : "",
        social_links, visibility,
        sections: dp.public_sections,
        reviews,
        // A suspended business takes no inquiries: the form is not shown (and the server refuses it too).
        inquiry: dp.public_inquiry_enabled === true && workspace.plan_status !== "suspended",
      },
    });
  } catch {
    return Response.json({ error: "Couldn't load this profile." }, { status: 500 });
  }
}));
