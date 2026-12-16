import { useT } from "@/lib/siteLanguage";
import { ArrowUpRight, Star } from "lucide-react";

/** Source: public Google listing checked November 20, 2026. */
export default function LearnerReviews() {
  const t = useT();
  return <section id="reviews" className="homepage-section homepage-reviews" aria-labelledby="homepage-reviews-title">
    <div className="homepage-section-heading homepage-section-heading-left">
      <span className="homepage-kicker">{t("From Echelon learners", "Des apprenants d'Echelon")}</span>
      <h2 id="homepage-reviews-title">{t("Learning that fits around the job.", "Un apprentissage qui s'adapte au travail.")}</h2>
      <p>{t("Real experiences from learners using Echelon to prepare.", "De vraies expériences d'apprenants qui se préparent avec Echelon.")}</p>
    </div>
    <figure className="homepage-review-card">
      <div className="flex gap-1 text-amber-500" role="img" aria-label={t("5 out of 5 stars", "5 étoiles sur 5")}>
        {Array.from({ length: 5 }, (_, index) => <Star key={index} size={20} fill="currentColor" aria-hidden="true" />)}
      </div>
      <blockquote cite="https://www.google.com/maps/place/?q=place_id:ChIJ_eBKhGWFK4gRayMFuRSVLys&hl=en">
        <p lang="en">“I have to retake my OIT certificate because it expired a long time ago. These mok questions are great, they explain if you got a question wrong along with what the correct answer is. I will be studying with this for sure.”</p>
      </blockquote>
      <figcaption>
        <strong>Canadian Veggie</strong>
        <span>{t("Google reviewer · 5 stars", "Avis Google · 5 étoiles")}</span>
        <small>{t("Public Google review, checked November 20, 2026. Original wording.", "Avis Google public, vérifié le 20 novembre 2026. Texte original, en anglais.")}</small>
      </figcaption>
    </figure>
    <a href="https://www.google.com/maps/place/?q=place_id:ChIJ_eBKhGWFK4gRayMFuRSVLys&hl=en" target="_blank" rel="noopener noreferrer" className="homepage-text-link">
      {t("Read reviews on Google", "Lire les avis sur Google")} <ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only">{t("(opens in a new tab)", "(s'ouvre dans un nouvel onglet)")}</span>
    </a>
  </section>;
}
