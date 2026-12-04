import { SITE_URL } from "../../data/site";

export const toNull = (v) => (typeof v === "string" ? (v.trim() === "" ? null : v.trim()) : v ?? null);

export function isValidUrl(v) {
  if (!v) return true;
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export function validateSeo({ seo_title, meta_description, canonical_url, og_image, twitter_image }) {
  const errors = {};
  const warnings = {};
  if (seo_title && seo_title.length > 70) warnings.seo_title = `${seo_title.length} characters — Google usually shows about 60.`;
  if (meta_description && meta_description.length > 170) warnings.meta_description = `${meta_description.length} characters — Google usually shows about 155.`;
  if (meta_description && meta_description.length < 50) warnings.meta_description = "Very short — aim for 120–155 characters.";
  if (canonical_url && !canonical_url.startsWith(SITE_URL)) errors.canonical_url = `Canonical must start with ${SITE_URL}`;
  if (og_image && !isValidUrl(og_image)) errors.og_image = "Enter a full image URL (https://…)";
  if (twitter_image && !isValidUrl(twitter_image)) errors.twitter_image = "Enter a full image URL (https://…)";
  return { errors, warnings };
}

export const dbError = (error) =>
  /row-level security|permission denied/i.test(error.message)
    ? "The database refused this change. Your account must be an active admin (check the profiles table and the RLS migration)."
    : /relation .* does not exist|Could not find the table/i.test(error.message)
      ? "SEO tables are missing. Run supabase/migrations/20261114000000_toolora_seo.sql in the Supabase SQL editor."
      : error.message;
