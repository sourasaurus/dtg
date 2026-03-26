export default async function handler(req, res) {
  try {
    const { url } = req.body;

    if (!url) {
      return res.status(400).json({ error: "Missing URL" });
    }

    // ✅ Extract ASIN
    const asinMatch = url.match(/\/([A-Z0-9]{10})(?:[/?]|$)/);
    if (!asinMatch) {
      return res.status(400).json({ error: "Invalid Amazon URL" });
    }

    const asin = asinMatch[1];

    // ✅ Fetch product data
    const rainforestRes = await fetch(
      `https://api.rainforestapi.com/request?api_key=${process.env.RAINFOREST_API_KEY}&type=product&amazon_domain=amazon.com&asin=${asin}`
    );

    const data = await rainforestRes.json();

    if (!data || !data.product) {
      console.error("Rainforest error:", data);
      return res.status(500).json({
        error: "Rainforest failed",
        details: data
      });
    }

    const product = data.product;

    // ✅ Extract fields safely
    const brand = product.brand || "";
    const title = product.title || "";
    const price =
      product?.buybox_winner?.price?.value ||
      product?.price?.value ||
      "";

    // ✅ Simple cleaning logic
    let cleanTitle = title
      .replace(brand, "")
      .replace(/\s+/g, " ")
      .trim();

    // Take first 6–10 words only
    cleanTitle = cleanTitle.split(" ").slice(0, 8).join(" ");

    // Final format
    const finalTitle = `${brand} ${cleanTitle} $${price}`.trim();

    return res.status(200).json({ title: finalTitle });

  } catch (error) {
    console.error("SERVER ERROR:", error);
    return res.status(500).json({ error: error.message });
  }
}
