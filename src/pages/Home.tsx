import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, unwrapList } from "../api/client";
import { useApp } from "../context/AppContext";

interface Category {
  _id: string;
  name_en: string;
  bg_color?: string;
  image?: string;
}

interface Provider {
  _id: string;
  business_name: string;
  average_rating?: number;
  profile_photo?: string;
  category?: { name_en?: string };
}

interface Offering {
  _id: string;
  title_en: string;
  base_price: number;
  image?: string;
  provider_id?: { _id: string; business_name: string; average_rating?: number };
}

const CAT_EMOJIS: Record<string, string> = {
  Beauty: "💄",
  Wellness: "🧘",
  Massage: "💆",
  Cleaning: "🧹",
  Maintenance: "🔧",
  AC: "❄️",
  Electrical: "⚡",
  Plumbing: "🚿",
  Professional: "💼",
  IT: "💻",
  Photography: "📸",
  default: "🔷",
};

function catEmoji(name: string) {
  for (const k of Object.keys(CAT_EMOJIS)) {
    if (name.includes(k)) return CAT_EMOJIS[k];
  }
  return CAT_EMOJIS.default;
}

export default function Home() {
  const { state, dispatch } = useApp();
  const nav = useNavigate();
  const [categories, setCategories] = useState<Category[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [featured, setFeatured] = useState<Offering[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get<unknown>("/categories?type=parent&limit=8", false), // API: GET /categories — parent categories for home grid
      api.get<unknown>("/providers?limit=6", false), // API: GET /providers — nearby providers list
      api.get<unknown>("/service-offerings/discover?limit=6", false), // API: GET /service-offerings/discover — best seller offerings
    ])
      .then(([cats, provs, disc]) => {
        setCategories(unwrapList<Category>(cats));
        setProviders(unwrapList<Provider>(provs));
        setFeatured(unwrapList<Offering>(disc));
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  function pickCategory(cat: Category) {
    dispatch({
      type: "PATCH_DRAFT",
      payload: { categoryId: cat._id, categoryName: cat.name_en },
    });
    nav(`/category/${cat._id}`);
  }

  function pickProvider(p: Provider) {
    dispatch({
      type: "PATCH_DRAFT",
      payload: { providerId: p._id, providerName: p.business_name },
    });
    nav(`/provider/${p._id}`);
  }

  function pickOffering(o: Offering) {
    dispatch({
      type: "PATCH_DRAFT",
      payload: {
        offeringId: o._id,
        providerId: o.provider_id?._id,
        providerName: o.provider_id?.business_name,
        basePrice: o.base_price,
        serviceTypeName: o.title_en,
      },
    });
    // /book/:offeringId/datetime — offeringId is in the URL, not hidden in state
    nav(`/book/${o._id}/datetime`);
  }

  const userName =
    (state.user as Record<string, string> | null)?.first_name ??
    (state.user as Record<string, string> | null)?.name ??
    "there";

  return (
    <div className="screen">
      {/* Header */}
      <div className="home-header">
        <div>
          <p className="greeting">Hello, {userName} 👋</p>
          <h2 className="home-title">What service do you need?</h2>
        </div>
        <button
          className="avatar-btn"
          onClick={() => dispatch({ type: "LOGOUT" })}
          title="Logout"
        >
          {userName[0]?.toUpperCase() ?? "U"}
        </button>
      </div>

      {/* Search */}
      <div className="search-bar">
        <span>🔍</span>
        <input
          className="search-input"
          placeholder="Search services…"
          readOnly
        />
      </div>

      {/* Categories */}
      <section className="section">
        <div className="section-header">
          <h3 className="section-title">Categories</h3>
        </div>
        {loading ? (
          <p className="loading-text">Loading…</p>
        ) : categories.length === 0 ? (
          <p className="empty-text">No categories yet.</p>
        ) : (
          <div className="category-grid">
            {categories.map((cat) => (
              <button
                key={cat._id}
                className="category-card"
                onClick={() => pickCategory(cat)}
              >
                <div
                  className="category-icon-bg"
                  style={{ background: cat.bg_color ?? "#3B3486" }}
                >
                  {cat.image ? (
                    <img
                      src={cat.image}
                      alt={cat.name_en}
                      className="category-img"
                    />
                  ) : (
                    <span className="category-emoji">
                      {catEmoji(cat.name_en)}
                    </span>
                  )}
                </div>
                <span className="category-name">{cat.name_en}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Featured / Best Sellers */}
      {featured.length > 0 && (
        <section className="section">
          <div className="section-header">
            <h3 className="section-title">Best Sellers</h3>
          </div>
          <div className="featured-scroll">
            {featured.map((o) => (
              <button
                key={o._id}
                className="featured-card"
                onClick={() => pickOffering(o)}
              >
                <div className="featured-img-box">
                  {o.image ? (
                    <img
                      src={o.image}
                      alt={o.title_en}
                      className="featured-img"
                    />
                  ) : (
                    <div className="featured-img-placeholder">✨</div>
                  )}
                </div>
                <div className="featured-info">
                  <p className="featured-title">{o.title_en}</p>
                  <p className="featured-provider">
                    {o.provider_id?.business_name}
                  </p>
                  <p className="featured-price">
                    KWD {Number(o.base_price).toFixed(3)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Nearby Providers */}
      <section className="section">
        <div className="section-header">
          <h3 className="section-title">Nearby Providers</h3>
          <button className="link-btn">See all</button>
        </div>
        {loading ? (
          <p className="loading-text">Loading…</p>
        ) : providers.length === 0 ? (
          <p className="empty-text">No providers found.</p>
        ) : (
          <div className="provider-list">
            {providers.map((p) => (
              <button
                key={p._id}
                className="provider-card"
                onClick={() => pickProvider(p)}
              >
                <div className="provider-img-box">
                  {p.profile_photo ? (
                    <img
                      src={p.profile_photo}
                      alt={p.business_name}
                      className="provider-img"
                    />
                  ) : (
                    <div className="provider-img-placeholder">
                      {p.business_name[0]}
                    </div>
                  )}
                </div>
                <div className="provider-info">
                  <p className="provider-name">{p.business_name}</p>
                  <p className="provider-cat">
                    {p.category?.name_en ?? "Services"}
                  </p>
                </div>
                <div className="provider-rating">
                  <span className="star">★</span>
                  <span>{p.average_rating?.toFixed(1) ?? "—"}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
