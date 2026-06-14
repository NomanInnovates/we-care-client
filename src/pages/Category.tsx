import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api/client";
import { useApp } from "../context/AppContext";

interface ServiceType {
  _id: string;
  name_en: string;
  image?: string;
}
interface Subcategory {
  _id: string;
  name_en: string;
  service_types: ServiceType[];
}
interface CategoryTree {
  name_en: string;
  subcategories: Subcategory[];
}

export default function Category() {
  const { id } = useParams<{ id: string }>();
  const { state, dispatch } = useApp();
  const nav = useNavigate();
  const [tree, setTree] = useState<CategoryTree | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    // API: GET /categories/:id/tree — full subcategory + service-type tree for this category
    api
      .get<CategoryTree>(`/categories/${id}/tree`, false)
      .then(setTree)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  function pickServiceType(st: ServiceType) {
    dispatch({
      type: "PATCH_DRAFT",
      payload: { serviceTypeId: st._id, serviceTypeName: st.name_en },
    });
    nav(`/service-type/${st._id}`);
  }

  return (
    <div className="screen">
      <div className="nav-header">
        <button className="back-btn" onClick={() => nav(-1)}>
          ←
        </button>
        <h2 className="nav-title">
          {state.draft.categoryName ?? tree?.name_en ?? "Category"}
        </h2>
      </div>

      {loading && <p className="loading-text">Loading…</p>}
      {error && <p className="error-msg">{error}</p>}

      {tree?.subcategories.map((sub) => (
        <section key={sub._id} className="section">
          <h3 className="section-title">{sub.name_en}</h3>
          <div className="service-type-grid">
            {sub.service_types.map((st) => (
              <button
                key={st._id}
                className="service-type-card"
                onClick={() => pickServiceType(st)}
              >
                <div className="service-type-img-box">
                  {st.image ? (
                    <img
                      src={st.image}
                      alt={st.name_en}
                      className="service-type-img"
                    />
                  ) : (
                    <div className="service-type-placeholder">✂️</div>
                  )}
                </div>
                <span className="service-type-name">{st.name_en}</span>
              </button>
            ))}
          </div>
          {sub.service_types.length === 0 && (
            <p className="empty-text">No services in this subcategory yet.</p>
          )}
        </section>
      ))}

      {!loading && !error && tree?.subcategories?.length === 0 && (
        <p className="empty-text">No subcategories found.</p>
      )}
    </div>
  );
}
