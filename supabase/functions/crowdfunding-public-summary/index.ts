import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "public, max-age=30, stale-while-revalidate=60",
};

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "GET") return response({ error: "Method not allowed" }, 405);

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const keyBundle = Deno.env.get("SUPABASE_SECRET_KEYS");
    const legacyServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    let secretKey = legacyServiceKey ?? "";
    if (keyBundle) {
      try {
        const parsed = JSON.parse(keyBundle);
        secretKey = parsed.default ?? secretKey;
      } catch {
        // Fall back to the legacy server-side service key when available.
      }
    }
    if (!url || !secretKey) {
      console.error("Required Supabase server environment is unavailable.");
      return response({ error: "Public summary is temporarily unavailable." }, 503);
    }

    const db = createClient(url, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const site = db.schema("arise_site");

    const [settingsResult, categoriesResult, contributionsResult, expensesResult, allocationsResult, providersResult] =
      await Promise.all([
        site.from("crowdfunding_settings")
          .select("campaign_name,beneficiary_name,collections_enabled,international_enabled,compliance_review_status,receiving_account_verified")
          .eq("id", true).maybeSingle(),
        site.from("crowdfunding_categories")
          .select("id,slug,title,description,display_order,is_general_fund,target_amount_minor,currency")
          .eq("is_active", true).order("display_order"),
        site.from("crowdfunding_contributions")
          .select("category_id,amount_minor,currency,status,source_type,received_at")
          .eq("status", "received"),
        site.from("crowdfunding_expenses")
          .select("category_id,amount_minor,currency,status")
          .eq("status", "paid"),
        site.from("crowdfunding_allocations")
          .select("category_id,amount_minor,currency"),
        site.from("crowdfunding_payment_providers")
          .select("id,coverage")
          .eq("enabled", true).eq("approval_status", "approved"),
      ]);

    const errors = [settingsResult, categoriesResult, contributionsResult, expensesResult, allocationsResult, providersResult]
      .filter((item) => item.error);
    if (errors.length) {
      console.error("Crowdfunding summary query failed:", errors.map((item) => item.error?.message));
      return response({ error: "Public summary is temporarily unavailable." }, 503);
    }

    const settings = settingsResult.data;
    const categories = categoriesResult.data ?? [];
    const contributions = contributionsResult.data ?? [];
    const expenses = expensesResult.data ?? [];
    const allocations = allocationsResult.data ?? [];
    const approvedProviders = providersResult.data ?? [];

    const totals = new Map<string, { currency: string; raised_minor: number; allocated_minor: number; spent_minor: number }>();
    const getTotal = (categoryId: string | null, currency: string) => {
      const key = (categoryId ?? "general") + ":" + currency;
      if (!totals.has(key)) totals.set(key, { currency, raised_minor: 0, allocated_minor: 0, spent_minor: 0 });
      return totals.get(key)!;
    };
    for (const item of contributions) getTotal(item.category_id, item.currency).raised_minor += Number(item.amount_minor);
    for (const item of allocations) getTotal(item.category_id, item.currency).allocated_minor += Number(item.amount_minor);
    for (const item of expenses) getTotal(item.category_id, item.currency).spent_minor += Number(item.amount_minor);

    const allocatedOutByCurrency = new Map<string, number>();
    for (const item of allocations) {
      allocatedOutByCurrency.set(
        item.currency,
        (allocatedOutByCurrency.get(item.currency) ?? 0) + Number(item.amount_minor),
      );
    }

    const summary = categories.map((category) => {
      const categoryRows = [...totals.entries()]
        .filter(([key]) => key.startsWith(category.id + ":"))
        .map(([, value]) => value);
      const currencies = new Set(categoryRows.map((value) => value.currency));
      if (category.is_general_fund) {
        for (const currency of allocatedOutByCurrency.keys()) currencies.add(currency);
      }
      const categoryTotals = [...currencies].map((currency) => {
        const existing = categoryRows.find((value) => value.currency === currency);
        return {
          currency,
          raised_minor: existing?.raised_minor ?? 0,
          allocated_minor: category.is_general_fund
            ? (allocatedOutByCurrency.get(currency) ?? 0)
            : (existing?.allocated_minor ?? 0),
          spent_minor: existing?.spent_minor ?? 0,
        };
      });
      return {
        id: category.id,
        slug: category.slug,
        title: category.title,
        description: category.description,
        is_general_fund: category.is_general_fund,
        target_amount_minor: category.target_amount_minor,
        currency: category.currency,
        totals: categoryTotals,
      };
    });

    const domesticProviderReady = approvedProviders.some((provider) =>
      provider.coverage === "domestic" || provider.coverage === "both"
    );
    const internationalProviderReady = approvedProviders.some((provider) =>
      provider.coverage === "international" || provider.coverage === "both"
    );
    const collectionsOpen = Boolean(
      settings?.collections_enabled &&
      settings?.receiving_account_verified &&
      settings?.compliance_review_status === "approved" &&
      domesticProviderReady
    );

    const totalsByCurrency: Record<string, { raised_minor: number; allocated_minor: number; spent_minor: number }> = {};
    const addOverall = (currency: string, key: "raised_minor" | "allocated_minor" | "spent_minor", amount: number) => {
      totalsByCurrency[currency] ??= { raised_minor: 0, allocated_minor: 0, spent_minor: 0 };
      totalsByCurrency[currency][key] += amount;
    };
    for (const item of contributions) addOverall(item.currency, "raised_minor", Number(item.amount_minor));
    for (const item of allocations) addOverall(item.currency, "allocated_minor", Number(item.amount_minor));
    for (const item of expenses) addOverall(item.currency, "spent_minor", Number(item.amount_minor));

    return response({
      campaign_name: settings?.campaign_name ?? "Benue Arise for Hon 2027",
      beneficiary_name: settings?.beneficiary_name ?? "Prof. (Chief) Sebastine Tartenger Hon, SAN",
      collections_open: collectionsOpen,
      international_contributions_available: Boolean(collectionsOpen && settings?.international_enabled && internationalProviderReady),
      totals_by_currency: totalsByCurrency,
      categories: summary,
      updated_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Crowdfunding public summary error:", error);
    return response({ error: "Public summary is temporarily unavailable." }, 500);
  }
});