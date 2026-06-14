import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, unwrapList } from "../api/client";
import { useApp } from "../context/AppContext";

interface Offering {
  _id: string;
  title_en: string;
  base_price: number;
  image?: string;
}

interface StoreFront {
  business_name: string;
  bio?: string;
  average_rating: number;
  total_reviews: number;
  is_open: boolean;
  profile_photo?: string;
}

export default function ProviderServices() {
  const { providerId } = useParams<{ providerId: string }>();
  const { state, dispatch } = useApp();
  const nav = useNavigate();
  const [provider, setProvider] = useState<StoreFront | null>(null);
  const [offerings, setOfferings] = useState<Offering[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    Promise.all([
      api.get<StoreFront>(`/providers/${providerId}/storefront`, false), // API: GET /providers/:id/storefront — provider profile card
      api.get<unknown>(`/service-offerings/provider/${providerId}`, false), // API: GET /service-offerings/provider/:id — all offerings by this provider
    ])
      .then(([sf, offs]) => {
        setProvider(sf);
        setOfferings(unwrapList<Offering>(offs));
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [providerId]);

  function pick(o: Offering) {
    dispatch({
      type: "PATCH_DRAFT",
      payload: {
        offeringId: o._id,
        providerId,
        providerName: state.draft.providerName ?? provider?.business_name,
        basePrice: o.base_price,
        serviceTypeName: o.title_en,
      },
    });
    // /book/:offeringId/datetime — offeringId travels in the URL
    nav(`/book/${o._id}/datetime`);
  }

  return (
    <div className="screen">
      <div className="nav-header">
        <button className="back-btn" onClick={() => nav(-1)}>
          ←
        </button>
        <h2 className="nav-title">
          {state.draft.providerName ?? provider?.business_name ?? "Provider"}
        </h2>
      </div>

      {provider && (
        <div className="provider-header-card">
          <div className="provider-header-img">
            {provider.profile_photo ? (
              <img
                src={provider.profile_photo}
                alt=""
                className="provider-img"
              />
            ) : (
              <div className="provider-img-placeholder">
                {provider.business_name[0]}
              </div>
            )}
          </div>
          <div>
            <h3 className="provider-name">{provider.business_name}</h3>
            {provider.bio && <p className="provider-bio">{provider.bio}</p>}
            <div className="provider-meta">
              <span className="star">★</span>
              <span>
                {provider.average_rating.toFixed(1)} ({provider.total_reviews}{" "}
                reviews)
              </span>
              <span
                className={`status-badge ${provider.is_open ? "status-badge--open" : "status-badge--closed"}`}
              >
                {provider.is_open ? "Open" : "Closed"}
              </span>
            </div>
          </div>
        </div>
      )}

      {loading && <p className="loading-text">Loading…</p>}

      <section className="section">
        <h3 className="section-title">Services</h3>
        {!loading && offerings.length === 0 && (
          <p className="empty-text">No services listed yet.</p>
        )}
        <div className="offering-list">
          {offerings.map((o) => (
            <button
              key={o._id}
              className="offering-card"
              onClick={() => pick(o)}
            >
              <div className="offering-img-box">
                {o.image ? (
                  <img
                    src={o.image}
                    alt={o.title_en}
                    className="offering-img"
                  />
                ) : (
                  <div className="offering-img-placeholder">✨</div>
                )}
              </div>
              <div className="offering-info">
                <p className="offering-title">{o.title_en}</p>
                <p className="offering-price">
                  KWD {Number(o.base_price).toFixed(3)}
                </p>
              </div>
              <span className="offering-arrow">›</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
