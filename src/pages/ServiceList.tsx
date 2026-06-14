import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, unwrapList } from "../api/client";
import { useApp } from "../context/AppContext";

interface Offering {
  _id: string;
  title_en: string;
  description_en?: string;
  base_price: number;
  duration_minutes?: number;
  image?: string;
  provider?: {
    _id: string;
    business_name: string;
    average_rating?: number;
    profile_photo?: string;
  };
}

export default function ServiceList() {
  const { serviceTypeId } = useParams<{ serviceTypeId: string }>();
  const { state, dispatch } = useApp();
  const nav = useNavigate();
  const [offerings, setOfferings] = useState<Offering[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    // API: GET /service-offerings/discover?service_type_id=:id — offerings for this service type (public)
    api
      .get<unknown>(
        `/service-offerings/discover?service_type_id=${serviceTypeId}&limit=20`,
        false,
      )
      .then((data) => setOfferings(unwrapList<Offering>(data)))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [serviceTypeId]);

  function pick(o: Offering) {
    dispatch({
      type: "PATCH_DRAFT",
      payload: {
        offeringId: o._id,
        providerId: o.provider?._id,
        providerName: o.provider?.business_name,
        basePrice: o.base_price,
        serviceTypeName: state.draft.serviceTypeName ?? o.title_en,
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
          {state.draft.serviceTypeName ?? "Services"}
        </h2>
      </div>

      {loading && <p className="loading-text">Loading…</p>}
      {error && <p className="error-msg">{error}</p>}

      {!loading && offerings.length > 0 && (
        <p className="result-count">Result found ({offerings.length})</p>
      )}

      {!loading && offerings.length === 0 && !error && (
        <p className="empty-text">No services available for this type yet.</p>
      )}

      <div className="offering-list">
        {offerings.map((o) => (
          <button key={o._id} className="offering-card" onClick={() => pick(o)}>
            <div className="offering-img-box">
              {o.image ? (
                <img src={o.image} alt={o.title_en} className="offering-img" />
              ) : (
                <div className="offering-img-placeholder">
                  {o.provider?.business_name?.[0] ?? "?"}
                </div>
              )}
            </div>
            <div className="offering-info">
              <p className="offering-title">{o.description_en ?? o.title_en}</p>
              <p className="offering-provider">{o.provider?.business_name}</p>
              <p className="offering-price">
                KWD {Number(o.base_price).toFixed(3)}
              </p>
              <p className="offering-duration">
                {o?.duration_minutes || 0} minutes
              </p>
            </div>
            <div className="offering-right">
              {o.provider?.average_rating !== undefined && (
                <div className="offering-rating">
                  <span className="star">★</span>
                  <span>{o.provider.average_rating.toFixed(1)}</span>
                </div>
              )}
              <span className="offering-arrow">›</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
