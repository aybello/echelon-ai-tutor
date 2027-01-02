// Echelon Institute — Pricing Page
// Shows all individual Practice Passes
// Stripe Checkout integration via tRPC

import { useT, currentSiteLanguage } from "@/lib/siteLanguage";
import { useState, useEffect, useMemo, useRef } from "react";
import { BarChart3, BookOpen, Building2, Gift, LibraryBig, Lightbulb, PencilLine, Repeat, Ruler, Smartphone, Target, User } from "lucide-react";
import SiteFooter from "@/components/SiteFooter";
import { useGeoRegion } from "@/hooks/useGeoRegion";
import { Link, useSearch, useLocation } from "wouter";
import { checkoutMarket } from "@/lib/checkoutMarket";
import { useReferralCheckout } from "@/components/adoption/ReferralCheckout";
import { trpc } from "@/lib/trpc";
import { getAnonymousAnalyticsId } from "@/lib/anonymousAnalytics";
import { getMarketingAttribution } from "@/lib/marketingAnalytics";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useUSExamSchedule } from "@/hooks/useUSExamSchedule";
import { INDIVIDUAL_REFUND_SUMMARY, REFUND_CONTACT_EMAIL, TEAM_REFUND_SUMMARY } from "@shared/refundPolicy";
import { useAuth } from "@/_core/hooks/useAuth";
import CheckoutContactModal from "@/components/CheckoutContactModal";
import NotifyModal from "@/components/NotifyModal";
import LandingNav from "@/components/LandingNav";
import { TutorGuideMark } from "@/components/TutorGuideMark";
import { operatorInventory } from "@shared/operatorInventory";
import { TEAM_FLEX_FROM_CENTS } from "@shared/pricingCatalogue";
import { teamCad } from "@/lib/teamCad";
import { ALL_PRODUCTS as SHARED_PRODUCTS, PRODUCT_STUDY_PATHS, formatProductPrice, usPricedProduct } from "@shared/products";
import { availablePricingSelection, buildPricingHref, courseProvinceHref, readPricingSelection, requestedPricingKey } from "@shared/funnelNavigation";
import { isNovaScotiaCourseSupported, NOVA_SCOTIA_EXAM_GUIDANCE_URL, NOVA_SCOTIA_PREPARATION_NOTE } from "@shared/novaScotiaPreparation";
import { readUSStudyContext } from "@shared/usStudyContext";
import { getStateByCode, usCatalogueCourses, usLocalExamLabel } from "@shared/usExamRouting";
import { sharedWpiCheckoutSelection, readIndividualCheckoutContext } from "@/lib/checkoutJurisdiction";
import USCourseFit from "@/components/USCourseFit";
import { usCatalogueProduct } from "@/lib/usCoursePass";
import { isAllProvincesCourse, resolveCourseKey } from "@shared/courseRegistry";
import { TRADES, US_TRADES, tradeForCourse } from "@shared/trades";
import { getReleasedUSProduct, US_TRADE_RELEASE_KEYS } from "@shared/usCommercialRelease";
import PricingTrades, { type PricingTradeChoice } from "@/components/PricingTrades";
import { hostnameFromAuthority, regionalDiscoverySearch, SITE_ORIGINS, siteForHostname } from "@shared/sitePolicy";
import { getSubscriptionExamTypes, EXAM_LABELS } from "@/lib/examMeta";
import { useProvince } from "@/hooks/useProvince";
import {
  getTeamBasePriceCents,
  getTeamTotalPriceCents,
  getTeamEffectiveSeatPriceCents,
  getTeamEffectiveDiscountPct,
  getTeamSavingsCents,
} from "@shared/teamPricing";

const flexFrom = TEAM_FLEX_FROM_CENTS / 100;

/** Helper: get the canonical CAD price from shared/products.ts by product key */
function sharedPrice(key: string): number {
  return SHARED_PRODUCTS.find(p => p.key === key)?.priceCAD ?? 0;
}

/** The same selected offer drives the picker, price card and checkout CTA. */
function priceLabel(key: string, us: boolean): string | undefined {
  const product = SHARED_PRODUCTS.find(item => item.key === key);
  const offer = us ? usPricedProduct(product) : product;
  return offer && formatProductPrice(offer);
}

type SubscriptionTier = "class1" | "class2" | "class3" | "class4" | "all-access";
type SubscriptionProvince = "ontario" | "western";

interface SubTier {
  tier: SubscriptionTier;
  label: string;
  price: string;
  priceNum: number;
  tagline: string;
  features: string[];
  badge?: string;
  highlight?: boolean;
}

const SUB_TIERS_ONTARIO = (tr: ReturnType<typeof useT>) : SubTier[] => [
  { tier: "class1",     label: tr("Class 1", "Classe 1"),    price: "$99",  priceNum: 9900,  tagline: tr("OIT + Class 1 — all 4 tracks", "OIT + classe 1 — les 4 parcours"),         features: [tr("OIT Water & Wastewater", "OIT eau potable & eaux usées"), tr("Class 1 Water Treatment", "Classe 1 Traitement de l’eau potable"), tr("Class 1 Wastewater Treatment", "Classe 1 Traitement des eaux usées"), tr("Class 1 Water Distribution and Supply", "Classe 1 Distribution et approvisionnement en eau potable"), tr("Class 1 Wastewater Collection", "Classe 1 Collecte des eaux usées"), tr("AI Tutor & Flashcards", "Tuteur IA & cartes mémoire")] },
  { tier: "class2",     label: tr("Class 2", "Classe 2"),    price: "$149", priceNum: 14900, tagline: tr("Class 2 — all 4 tracks", "Classe 2 — les 4 parcours"),              features: [tr("Class 2 Water Treatment", "Classe 2 Traitement de l’eau potable"), tr("Class 2 Wastewater Treatment", "Classe 2 Traitement des eaux usées"), tr("Class 2 Water Distribution and Supply", "Classe 2 Distribution et approvisionnement en eau potable"), tr("Class 2 Wastewater Collection", "Classe 2 Collecte des eaux usées"), tr("AI Tutor & Flashcards", "Tuteur IA & cartes mémoire")] },
  { tier: "class3",     label: tr("Class 3", "Classe 3"),    price: "$199", priceNum: 19900, tagline: tr("Class 3 — all 4 tracks", "Classe 3 — les 4 parcours"),              features: [tr("Class 3 Water Treatment", "Classe 3 Traitement de l’eau potable"), tr("Class 3 Wastewater Treatment", "Classe 3 Traitement des eaux usées"), tr("Class 3 Water Distribution and Supply", "Classe 3 Distribution et approvisionnement en eau potable"), tr("Class 3 Wastewater Collection", "Classe 3 Collecte des eaux usées"), tr("AI Tutor & Flashcards", "Tuteur IA & cartes mémoire")] },
  { tier: "class4",     label: tr("Class 4", "Classe 4"),    price: "$249", priceNum: 24900, tagline: tr("Class 4 — all 4 tracks + WQA", "Classe 4 — les 4 volets + WQA"),        features: [tr("Class 4 Water Treatment", "Traitement de l’eau de classe 4"), tr("Class 4 Wastewater Treatment", "Traitement des eaux usées de classe 4"), tr("Class 4 Water Distribution and Supply", "Distribution et approvisionnement en eau de classe 4"), tr("Class 4 Wastewater Collection", "Collecte des eaux usées de classe 4"), tr("WQA Exam Prep", "Préparation à l’examen WQA"), tr("AI Tutor & Flashcards", "Tuteur IA & cartes mémoire")] },
  { tier: "all-access", label: "All-Access", price: "$349", priceNum: 34900, tagline: tr("Every Ontario exam type — all classes", "Tous les types d’examens de l’Ontario — toutes les classes"), features: [tr("All classes (1 through 4)", "Toutes les classes (1 à 4)"), tr("All 4 tracks: Water Treatment, Wastewater Treatment, Water Distribution and Supply, Wastewater Collection", "Les 4 volets : traitement de l’eau, traitement des eaux usées, distribution et approvisionnement en eau, collecte des eaux usées"), tr("WQA Exam Prep", "Préparation à l’examen WQA"), tr("AI Tutor & Flashcards", "Tuteur IA & cartes mémoire"), tr("Unlimited attempts", "Tentatives illimitées")], badge: tr("Best Value", "Meilleur rapport qualité-prix"), highlight: true },
];

const SUB_TIERS_WPI = (tr: ReturnType<typeof useT>) : SubTier[] => [
  { tier: "class1",     label: tr("Class I", "Classe I"),    price: "$149", priceNum: 14900, tagline: tr("Class I — all 4 WPI tracks", "Classe I — les 4 volets WPI"),          features: [tr("Class I Water Treatment", "Traitement de l’eau de classe I"), tr("Class I Wastewater Treatment", "Traitement des eaux usées de classe I"), tr("Class I Water Distribution", "Distribution de l’eau de classe I"), tr("Class I Wastewater Collection", "Collecte des eaux usées de classe I"), tr("AI Tutor & Flashcards", "Tuteur IA & cartes mémoire")] },
  { tier: "class2",     label: tr("Class II", "Classe II"),   price: "$199", priceNum: 19900, tagline: tr("Class II — all 4 WPI tracks", "Classe II — les 4 volets WPI"),         features: [tr("Class II Water Treatment", "Traitement de l’eau de classe II"), tr("Class II Wastewater Treatment", "Traitement des eaux usées de classe II"), tr("Class II Water Distribution", "Distribution de l’eau de classe II"), tr("Class II Wastewater Collection", "Collecte des eaux usées de classe II"), tr("AI Tutor & Flashcards", "Tuteur IA & cartes mémoire")] },
  { tier: "class3",     label: tr("Class III", "Classe III"),  price: "$249", priceNum: 24900, tagline: tr("Class III — all 4 WPI tracks", "Classe III — les 4 volets WPI"),        features: [tr("Class III Water Treatment", "Traitement de l’eau de classe III"), tr("Class III Wastewater Treatment", "Traitement des eaux usées de classe III"), tr("Class III Water Distribution", "Distribution de l’eau de classe III"), tr("Class III Wastewater Collection", "Collecte des eaux usées de classe III"), tr("AI Tutor & Flashcards", "Tuteur IA & cartes mémoire")] },
  { tier: "class4",     label: tr("Class IV", "Classe IV"),   price: "$299", priceNum: 29900, tagline: tr("Class IV — all 4 WPI tracks", "Classe IV — les 4 volets WPI"),         features: [tr("Class IV Water Treatment", "Traitement de l’eau de classe IV"), tr("Class IV Wastewater Treatment", "Traitement des eaux usées de classe IV"), tr("Class IV Water Distribution", "Distribution de l’eau de classe IV"), tr("Class IV Wastewater Collection", "Collecte des eaux usées de classe IV"), tr("AI Tutor & Flashcards", "Tuteur IA & cartes mémoire")] },
  { tier: "all-access", label: "All-Access", price: "$399", priceNum: 39900, tagline: tr("Every WPI exam type — all classes", "Tous les types d’examens WPI — toutes les classes"),   features: [tr("All classes (I through IV)", "Toutes les classes (I à IV)"), tr("Water Treatment + Wastewater Treatment", "Traitement de l’eau + Traitement des eaux usées"), tr("Water Distribution + Wastewater Collection", "Distribution de l’eau + Collecte des eaux usées"), tr("AI Tutor & Flashcards", "Tuteur IA & cartes mémoire"), tr("Unlimited attempts", "Tentatives illimitées")], badge: tr("Best Value", "Meilleur rapport qualité-prix"), highlight: true },
];

const LOGO_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310519663446228701/9KAR7mkGo7x7xavTEeEpiA/echelon-icon-v2_5c9ed3a7.webp";

// ─── Product definitions ───────────────────────────────────────────────────────────────────────
// priceCAD is sourced from shared/products.ts via sharedPrice() — never hardcode prices here.
// UI-only fields (color, bg, border, badge, features) live here as presentation metadata.
/** Courses grouped under their price, lowest first, for the price list. */
function pricesByAmount<T extends { key: string }>(products: T[], us: boolean): { price: string; courses: T[] }[] {
  const rows = new Map<string, T[]>();
  for (const product of products) {
    const label = priceLabel(product.key, us);
    if (label) rows.set(label, [...(rows.get(label) ?? []), product]);
  }
  const amount = (label: string) => Number(label.replace(/[^0-9.]/g, ""));
  return Array.from(rows, ([price, courses]) => ({ price, courses })).sort((a, b) => amount(a.price) - amount(b.price));
}

interface Product {
  key: string;
  name: string;
  shortName: string;
  description: string;
  priceCAD: number; // cents
  examTypes: string[];
  badge?: string;
  badgeColor?: string;
  color: string;
  bg: string;
  border: string;
  available: boolean;
  features?: string[]; // optional highlight bullets shown on the card
}

const FLASHCARD_ROUTES: Record<string, string> = {
  "us-class1-water": "/us-class1-water-flashcards",
  "us-class1-water-dist": "/us-class1-water-dist-flashcards",
  "us-texas-class-d-water": "/us-texas-class-d-water-flashcards",
  "oit": "/oit-water-flashcards",
  "oit-ww": "/oit-ww-flashcards",
  "class1-water": "/class1-water-flashcards",
  "class1-ww": "/class1-ww-flashcards",
  "class2-water": "/class2-water-flashcards",
  "class2-ww": "/class2-ww-flashcards",
  "class3-water": "/class3-water-flashcards",
  "class3-ww": "/class3-ww-flashcards",
  "class4-water": "/class4-water-flashcards",
  "class4-ww": "/class4-ww-flashcards",
  "class1-water-dist": "/class1-water-dist-flashcards",
  "limited-surface-water": "/limited-surface-water-flashcards",
  "class2-water-dist": "/class2-water-dist-flashcards",
  "class3-water-dist": "/class3-water-dist-flashcards",
  "class4-water-dist": "/class4-water-dist-flashcards",
  "class1-wastewater-coll": "/class1-wastewater-coll-flashcards",
  "class2-wastewater-coll": "/class2-wastewater-coll-flashcards",
  "class3-wastewater-coll": "/class3-wastewater-coll-flashcards",
  "class4-wastewater-coll": "/class4-wastewater-coll-flashcards",
  "wqa": "/wqa-flashcards",
  "wpi-class1-water": "/wpi-class1-water-flashcards",
  "wpi-class2-water": "/wpi-class2-water-flashcards",
  "wpi-class3-water": "/wpi-class3-water-flashcards",
  "wpi-class4-water": "/wpi-class4-water-flashcards",
  "wpi-class1-wastewater": "/wpi-class1-wastewater-flashcards",
  "wpi-class2-wastewater": "/wpi-class2-wastewater-flashcards",
  "wpi-class3-wastewater": "/wpi-class3-wastewater-flashcards",
  "wpi-class4-wastewater": "/wpi-class4-wastewater-flashcards",
  "wpi-class1-water-dist": "/wpi-class1-water-dist-flashcards",
  "wpi-class2-water-dist": "/wpi-class2-water-dist-flashcards",
  "wpi-class3-water-dist": "/wpi-class3-water-dist-flashcards",
  "wpi-class4-water-dist": "/wpi-class4-water-dist-flashcards",
  "wpi-class1-water-coll": "/wpi-class1-water-coll-flashcards",
  "wpi-class2-water-coll": "/wpi-class2-water-coll-flashcards",
  "wpi-class3-water-coll": "/wpi-class3-water-coll-flashcards",
  "wpi-class4-water-coll": "/wpi-class4-water-coll-flashcards",
};

const INDIVIDUAL = (tr: ReturnType<typeof useT>) : Product[] => [
  {
    key: "oit",
    name: tr("OIT Practice Pass", "Accès aux exercices OIT"),
    shortName: "OIT",
    description: tr("Operator-in-Training — foundation water treatment, safety, and Ontario regulations. Your first step toward a licensed career.", "Opérateur en formation — notions de base du traitement de l’eau, sécurité et réglementation de l’Ontario. Votre premier pas vers une carrière d’opérateur agréé."),
    priceCAD: sharedPrice("oit"),
    examTypes: ["oit"],
    badge: tr("Available Now", "Disponible maintenant"),
    badgeColor: "#16A34A",
    color: "#1D4ED8",
    bg: "#EFF6FF",
    border: "#BFDBFE",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("Formula sheet", "Feuille de formules"), tr("AI Tutor", "Tuteur IA"), "flashcards", tr("Module study notes", "Notes d’étude par module")],
  },
  {
    key: "class1-water",
    name: tr("Class 1 Water Treatment", "Classe 1 Traitement de l’eau potable"),
    shortName: tr("Class 1 Water", "Eau de classe 1"),
    description: tr("Coagulation, filtration, disinfection, CT values, and O. Reg. 128/04. Pass faster with Canada-specific AI explanations.", "Coagulation, filtration, désinfection, valeurs CT et Règl. de l’Ont. 128/04. Réussissez plus rapidement grâce aux explications de l’IA adaptées au contexte canadien."),
    priceCAD: sharedPrice("class1-water"),
    examTypes: ["class1-water"],
    badge: tr("Available Now", "Disponible maintenant"),
    badgeColor: "#16A34A",
    color: "#0369A1",
    bg: "#F0F9FF",
    border: "#BAE6FD",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("Class 1 Water formula sheet", "Feuille de formules : eau, classe 1"), tr("AI Tutor", "Tuteur IA"), "flashcards", tr("Module study notes", "Notes d’étude par module")],
  },
  {
    key: "class2-water",
    name: tr("Class 2 Water Treatment", "Classe 2 Traitement de l’eau potable"),
    shortName: tr("Class 2 Water", "Eau de classe 2"),
    description: tr("Advanced treatment processes, SCADA, corrosion control, membrane filtration, and process troubleshooting.", "Procédés de traitement avancés, SCADA, contrôle de la corrosion, filtration membranaire et dépannage des procédés."),
    priceCAD: sharedPrice("class2-water"),
    examTypes: ["class2-water"],
    badge: tr("Available Now", "Disponible maintenant"),
    badgeColor: "#16A34A",
    color: "#0E7490",
    bg: "#ECFEFF",
    border: "#A5F3FC",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("Class 2 Water formula sheet", "Feuille de formules : eau, classe 2"), tr("AI Tutor", "Tuteur IA"), "flashcards", tr("Module study notes", "Notes d’étude par module")],
  },
  {
    key: "class3-water",
    name: tr("Class 3 Water Treatment", "Classe 3 Traitement de l’eau potable"),
    shortName: tr("Class 3 Water", "Eau de classe 3"),
    description: tr("Application-level exam prep: LSI, CT values, membranes, lime softening, SCADA, source water, and advanced process control.", "Préparation à l’examen axée sur la mise en application : LSI, valeurs CT, membranes, adoucissement à la chaux, SCADA, eau de source d’approvisionnement et contrôle avancé des procédés."),
    priceCAD: sharedPrice("class3-water"),
    examTypes: ["class3-water"],
    badge: tr("Available Now", "Disponible maintenant"),
    badgeColor: "#16A34A",
    color: "#0F766E",
    bg: "#F0FDFA",
    border: "#99F6E4",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("Class 3 Water formula sheet", "Feuille de formules : eau, classe 3"), tr("AI Tutor", "Tuteur IA"), "flashcards", tr("Module study notes", "Notes d’étude par module")],
  },
  {
    key: "class4-water",
    name: tr("Class 4 Water Treatment", "Traitement de l’eau de classe 4"),
    shortName: tr("Class 4 Water", "Eau de classe 4"),
    description: tr("Chief operator-level exam prep: full system management, regulatory leadership, strategic operations, and emergency response.", "Préparation à l’examen de niveau opérateur en chef : gestion intégrale du système, leadership en matière de réglementation, exploitation stratégique et intervention d’urgence."),
    priceCAD: sharedPrice("class4-water"),
    examTypes: ["class4-water"],
    badge: tr("Available Now", "Disponible maintenant"),
    badgeColor: "#16A34A",
    color: "#1E3A8A",
    bg: "#EFF6FF",
    border: "#BFDBFE",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("Class 4 Water formula sheet", "Feuille de formules : eau, classe 4"), tr("AI Tutor", "Tuteur IA"), "flashcards", tr("Module study notes", "Notes d’étude par module")],
  },
  {
    key: "oit-ww",
    name: tr("OIT Wastewater Practice Pass", "Accès aux exercices OIT sur les eaux usées"),
    shortName: tr("OIT Wastewater", "OIT eaux usées"),
    description: tr("Operator-in-Training Wastewater — collection systems, basic treatment, safety, and Ontario regulations. Your first step toward a licensed wastewater career.", "Exploitant en formation en eaux usées — réseaux de collecte, traitement de base, sécurité et réglementation ontarienne. Votre premier pas vers une carrière d’exploitant agréé en eaux usées."),
    priceCAD: sharedPrice("oit-ww"),
    examTypes: ["oit-ww"],
    badge: tr("Available Now", "Disponible maintenant"),
    badgeColor: "#16A34A",
    color: "#0F766E",
    bg: "#F0FDFA",
    border: "#99F6E4",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("Formula sheet", "Feuille de formules"), tr("AI Tutor", "Tuteur IA"), "flashcards", tr("Module study notes", "Notes d’étude par module")],
  },
  {
    key: "class1-ww",
    name: tr("Class 1 Wastewater Treatment", "Classe 1 Traitement des eaux usées"),
    shortName: tr("Class 1 Wastewater", "Eaux usées classe 1"),
    description: tr("Primary and secondary treatment, activated sludge, solids handling, and Ontario regulations. Pass faster with AI-explained step-by-step solutions.", "Traitement primaire et secondaire, boues activées, gestion des solides et réglementation ontarienne. Réussissez plus rapidement grâce aux solutions expliquées étape par étape par l’IA."),
    priceCAD: sharedPrice("class1-ww"),
    examTypes: ["class1-ww"],
    badge: tr("Available Now", "Disponible maintenant"),
    badgeColor: "#16A34A",
    color: "#0F766E",
    bg: "#F0FDFA",
    border: "#99F6E4",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("Class 1 Wastewater formula sheet", "Feuille de formules : eaux usées, classe 1"), tr("AI Tutor", "Tuteur IA"), "flashcards", tr("Module study notes", "Notes d’étude par module")],
  },
  {
    key: "class2-ww",
    name: tr("Class 2 Wastewater Treatment", "Classe 2 Traitement des eaux usées"),
    shortName: tr("Class 2 Wastewater", "Eaux usées classe 2"),
    description: tr("Advanced secondary treatment, nutrient removal, biosolids management, and process troubleshooting.", "Traitement secondaire avancé, élimination des nutriments, gestion des biosolides et dépannage des procédés."),
    priceCAD: sharedPrice("class2-ww"),
    examTypes: ["class2-ww"],
    badge: tr("Available Now", "Disponible maintenant"),
    badgeColor: "#16A34A",
    color: "#065F46",
    bg: "#ECFDF5",
    border: "#6EE7B7",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("Class 2 Wastewater formula sheet", "Feuille de formules : eaux usées, classe 2"), tr("AI Tutor", "Tuteur IA"), "flashcards", tr("Module study notes", "Notes d’étude par module")],
  },
  {
    key: "class3-ww",
    name: tr("Class 3 Wastewater Treatment", "Classe 3 Traitement des eaux usées"),
    shortName: tr("Class 3 Wastewater", "Eaux usées classe 3"),
    description: tr("Advanced BNR, industrial pretreatment, biosolids, and regulatory compliance.", "Élimination biologique avancée des nutriments, prétraitement industriel, biosolides et conformité réglementaire."),
    priceCAD: sharedPrice("class3-ww"),
    examTypes: ["class3-ww"],
    badge: tr("Available Now", "Disponible maintenant"),
    badgeColor: "#16A34A",
    color: "#065F46",
    bg: "#ECFDF5",
    border: "#6EE7B7",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("Class 3 Wastewater formula sheet", "Feuille de formules : eaux usées, classe 3"), tr("AI Tutor", "Tuteur IA"), "flashcards", tr("Module study notes", "Notes d’étude par module")],
  },
  {
    key: "class4-ww",
    name: tr("Class 4 Wastewater Treatment", "Traitement des eaux usées de classe 4"),
    shortName: tr("Class 4 Wastewater", "Eaux usées classe 4"),
    description: tr("Plant superintendent level: BNR, MBR, biosolids, regulatory compliance, and emergency response.", "Niveau surintendant d’usine : élimination biologique des nutriments, bioréacteurs à membranes, biosolides, conformité réglementaire et interventions d’urgence."),
    priceCAD: sharedPrice("class4-ww"),
    examTypes: ["class4-ww"],
    badge: tr("Available Now", "Disponible maintenant"),
    badgeColor: "#16A34A",
    color: "#065F46",
    bg: "#ECFDF5",
    border: "#6EE7B7",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("Class 4 Wastewater formula sheet", "Feuille de formules : eaux usées, classe 4"), tr("AI Tutor", "Tuteur IA"), "flashcards", tr("Module study notes", "Notes d’étude par module")],
  },
  {
    key: "class1-water-dist",
    name: tr("Class 1 Water Distribution and Supply Practice Pass", "Accès aux exercices de distribution et d’approvisionnement en eau de classe 1"),
    shortName: tr("Class 1 Distribution & Supply", "Distribution & approvisionnement classe 1"),
    description: tr("Pipe materials, valve operation, hydrant maintenance, and pressure management. OWWCO Class 1 aligned.", "Matériaux des conduites, manœuvre des vannes, entretien des bornes-fontaines et gestion de la pression. Conforme aux exigences de classe 1 de l’OWWCO."),
    priceCAD: sharedPrice("class1-water-dist"),
    examTypes: ["class1-water-dist"],
    badge: tr("Available Now", "Disponible maintenant"),
    badgeColor: "#16A34A",
    color: "#0369A1",
    bg: "#F0F9FF",
    border: "#BAE6FD",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "flashcards", "Ontario OWWCO"],
  },
  {
    key: "limited-surface-water",
    name: tr("Limited System Surface Water Practice Pass", "Accès aux exercices du réseau limité d’eau de surface"),
    shortName: tr("Limited Surface Water", "Réseau limité d’eau de surface"),
    description: tr("Ontario Limited System Surface Water Certificate: Ontario rules, small-system filtration, UV and chlorination, sampling and adverse results, safety and metric water math.", "Certificat de réseau limité d’eau de surface de l’Ontario : règles de l’Ontario, filtration des petits réseaux, UV et chloration, échantillonnage et résultats défavorables, sécurité et calculs métriques."),
    priceCAD: sharedPrice("limited-surface-water"),
    examTypes: ["limited-surface-water"],
    badge: tr("New", "Nouveau"),
    badgeColor: "#16A34A",
    color: "#0369A1",
    bg: "#F0F9FF",
    border: "#BAE6FD",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "flashcards", tr("Module study notes", "Notes d’étude par module")],
  },
  {
    key: "class2-water-dist",
    name: tr("Class 2 Water Distribution and Supply Practice Pass", "Accès aux exercices de distribution et d’approvisionnement en eau de classe 2"),
    shortName: tr("Class 2 Distribution & Supply", "Distribution & approvisionnement classe 2"),
    description: tr("System design, water main installation, cross-connection control, and distribution operations. OWWCO Class 2 aligned.", "Conception des réseaux, installation de conduites principales d’eau, contrôle des raccordements croisés et exploitation des réseaux de distribution. Conforme aux exigences de classe 2 de l’OWWCO."),
    priceCAD: sharedPrice("class2-water-dist"),
    examTypes: ["class2-water-dist"],
    badge: tr("Available Now", "Disponible maintenant"),
    badgeColor: "#16A34A",
    color: "#0E7490",
    bg: "#ECFEFF",
    border: "#A5F3FC",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "flashcards", "Ontario OWWCO"],
  },
  {
    key: "class3-water-dist",
    name: tr("Class 3 Water Distribution and Supply Practice Pass", "Accès aux exercices de distribution et d’approvisionnement en eau de classe 3"),
    shortName: tr("Class 3 Distribution & Supply", "Distribution & approvisionnement classe 3"),
    description: tr("Advanced hydraulics, system modelling, asset management, and distribution system planning. OWWCO Class 3 aligned.", "Hydraulique avancée, modélisation des réseaux, gestion des actifs et planification des réseaux de distribution. Conforme aux exigences de classe 3 de l’OWWCO."),
    priceCAD: sharedPrice("class3-water-dist"),
    examTypes: ["class3-water-dist"],
    badge: tr("Available Now", "Disponible maintenant"),
    badgeColor: "#16A34A",
    color: "#1E40AF",
    bg: "#EFF6FF",
    border: "#BFDBFE",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "flashcards", "Ontario OWWCO"],
  },
  {
    key: "class4-water-dist",
    name: tr("Class 4 Water Distribution and Supply Practice Pass", "Accès aux exercices de distribution et d’approvisionnement en eau de classe 4"),
    shortName: tr("Class 4 Distribution & Supply", "Distribution & approvisionnement classe 4"),
    description: tr("Strategic asset management, risk-based frameworks, KPIs, capital planning, and regulatory compliance. OWWCO Class 4 aligned.", "Gestion stratégique des actifs, cadres fondés sur les risques, indicateurs clés de performance, planification des immobilisations et conformité réglementaire. Conforme aux exigences de classe 4 de l’OWWCO."),
    priceCAD: sharedPrice("class4-water-dist"),
    examTypes: ["class4-water-dist"],
    badge: tr("Available Now", "Disponible maintenant"),
    badgeColor: "#16A34A",
    color: "#4C1D95",
    bg: "#F5F3FF",
    border: "#C4B5FD",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "flashcards", "Ontario OWWCO"],
  },
  {
    key: "class1-wastewater-coll",
    name: tr("Class 1 Wastewater Collection Practice Pass", "Accès aux exercices de collecte des eaux usées de classe 1"),
    shortName: tr("Class 1 Collection", "Collecte classe 1"),
    description: tr("Collection system basics, I/I identification, manhole inspection, and O. Reg. 129/04. OWWCO Class 1 aligned.", "Notions de base des réseaux de collecte, détection des eaux d’infiltration/captage, inspection des regards et Règl. de l’Ont. 129/04. Conforme aux exigences de classe 1 de l’OWWCO."),
    priceCAD: sharedPrice("class1-wastewater-coll"),
    examTypes: ["class1-wastewater-coll"],
    badge: tr("Available Now", "Disponible maintenant"),
    badgeColor: "#16A34A",
    color: "#065F46",
    bg: "#ECFDF5",
    border: "#6EE7B7",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "flashcards", "Ontario OWWCO"],
  },
  {
    key: "class2-wastewater-coll",
    name: tr("Class 2 Wastewater Collection Practice Pass", "Accès aux exercices de collecte des eaux usées de classe 2"),
    shortName: tr("Class 2 Collection", "Collecte classe 2"),
    description: tr("Collection system design, sewer rehabilitation, pump station operations, and CSO management. OWWCO Class 2 aligned.", "Conception des réseaux de collecte, réhabilitation des égouts, exploitation des stations de pompage et gestion des débordements d’égouts unitaires. Conforme aux exigences de classe 2 de l’OWWCO."),
    priceCAD: sharedPrice("class2-wastewater-coll"),
    examTypes: ["class2-wastewater-coll"],
    badge: tr("Available Now", "Disponible maintenant"),
    badgeColor: "#16A34A",
    color: "#0F766E",
    bg: "#F0FDFA",
    border: "#99F6E4",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "flashcards", "Ontario OWWCO"],
  },
  {
    key: "class3-wastewater-coll",
    name: tr("Class 3 Wastewater Collection Practice Pass", "Accès aux exercices de collecte des eaux usées de classe 3"),
    shortName: tr("Class 3 Collection", "Collecte classe 3"),
    description: tr("Advanced hydraulics, CCTV inspection, force main design, and Long-Term Control Plans. OWWCO Class 3 aligned.", "Hydraulique avancée, inspection par caméra en circuit fermé, conception des conduites de refoulement et plans de contrôle à long terme. Conforme aux exigences de classe 3 de l’OWWCO."),
    priceCAD: sharedPrice("class3-wastewater-coll"),
    examTypes: ["class3-wastewater-coll"],
    badge: tr("Available Now", "Disponible maintenant"),
    badgeColor: "#16A34A",
    color: "#1D4ED8",
    bg: "#EFF6FF",
    border: "#BFDBFE",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "flashcards", "Ontario OWWCO"],
  },
  {
    key: "class4-wastewater-coll",
    name: tr("Class 4 Wastewater Collection Practice Pass", "Accès aux exercices de collecte des eaux usées de classe 4"),
    shortName: tr("Class 4 Collection", "Collecte classe 4"),
    description: tr("Strategic system management, lifecycle cost optimization, green infrastructure, and regulatory compliance. OWWCO Class 4 aligned.", "Gestion stratégique des réseaux, optimisation des coûts du cycle de vie, infrastructures vertes et conformité réglementaire. Conforme aux exigences de classe 4 de l’OWWCO."),
    priceCAD: sharedPrice("class4-wastewater-coll"),
    examTypes: ["class4-wastewater-coll"],
    badge: tr("Available Now", "Disponible maintenant"),
    badgeColor: "#16A34A",
    color: "#6D28D9",
    bg: "#F5F3FF",
    border: "#C4B5FD",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "flashcards", "Ontario OWWCO"],
  },
  {
    key: "wqa",
    name: tr("Water Quality Analyst Practice Pass", "Accès aux exercices d’analyste de la qualité de l’eau"),
    shortName: "WQA",
    description: tr("Water Quality Analyst exam prep — lab procedures, sampling, analytical methods, and Ontario regulations.", "Préparation à l’examen d’analyste de la qualité de l’eau — procédures de laboratoire, échantillonnage, méthodes d’analyse et réglementation ontarienne."),
    priceCAD: sharedPrice("wqa"),
    examTypes: ["wqa"],
    badge: tr("Available Now", "Disponible maintenant"),
    badgeColor: "#16A34A",
    color: "#B45309",
    bg: "#FFFBEB",
    border: "#FDE68A",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("Formula sheet", "Feuille de formules"), tr("AI Tutor", "Tuteur IA"), "flashcards", tr("Module study notes", "Notes d’étude par module")],
  },
  {
    key: "electrician-309a",
    name: tr("Red Seal Construction Electrician Pass", "Accès au cours d’électricien en construction, Sceau rouge"),
    shortName: tr("Red Seal Electrician", "Électricien, Sceau rouge"),
    description: tr("Prep for the Red Seal Construction Electrician exam, called 309A in Ontario: services and grounding, wiring, motors and controls, and signalling. It teaches code principles and does not reproduce Canadian Electrical Code rules or tables.", "Préparation en anglais à l’examen du Sceau rouge d’électricien en construction, appelé 309A en Ontario : branchements et mise à la terre, câblage, moteurs et commandes, signalisation. Le cours enseigne les principes du code et ne reproduit pas les règles ni les tableaux du Code canadien de l’électricité."),
    priceCAD: sharedPrice("electrician-309a"),
    examTypes: ["electrician-309a"],
    badge: tr("New", "Nouveau"),
    badgeColor: "#16A34A",
    color: "#92400E",
    bg: "#FFFBEB",
    border: "#FDE68A",
    available: true,
    features: [tr("100-question mock exams, 4 hours", "Examens blancs de 100 questions, 4 heures"), tr("Circuit drawings", "Schémas de circuits"), tr("Formula sheet", "Feuille de formules"), tr("AI Tutor", "Tuteur IA"), tr("Flashcards", "Cartes mémoire"), tr("Study notes", "Notes d’étude")],
  },
  {
    key: "wpi-class1-water",
    name: tr("WPI Class I Water Treatment Practice Pass", "Accès aux exercices WPI de traitement de l’eau de classe I"),
    shortName: tr("WPI Class I Water", "WPI eau classe I"),
    description: tr("Treatment process, equipment O&M, lab analysis, and source water. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB).", "Procédé de traitement, exploitation et entretien des équipements, analyses de laboratoire et eau de source d’approvisionnement. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB)."),
    priceCAD: sharedPrice("wpi-class1-water"),
    examTypes: ["wpi-class1-water"],
    badge: "WPI",
    badgeColor: "#0E7490",
    color: "#0E7490",
    bg: "#ECFEFF",
    border: "#A5F3FC",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("WPI formula sheet", "Feuille de formules WPI"), tr("AI Tutor", "Tuteur IA"), "BC / AB / SK / MB", "flashcards"],
  },
  {
    key: "wpi-class2-water",
    name: tr("WPI Class II Water Treatment Practice Pass", "Accès aux exercices WPI de traitement de l’eau de classe II"),
    shortName: tr("WPI Class II Water", "WPI eau classe II"),
    description: tr("Advanced treatment, system design, lab monitoring, and source water management. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB).", "Traitement avancé, conception des réseaux, suivi en laboratoire et gestion des sources d’approvisionnement en eau. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB)."),
    priceCAD: sharedPrice("wpi-class2-water"),
    examTypes: ["wpi-class2-water"],
    badge: "WPI",
    badgeColor: "#0E7490",
    color: "#0E7490",
    bg: "#ECFEFF",
    border: "#A5F3FC",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "BC / AB / SK / MB", "flashcards"],
  },
  {
    key: "wpi-class3-water",
    name: tr("WPI Class III Water Treatment Practice Pass", "Accès aux exercices WPI de traitement de l’eau de classe III"),
    shortName: tr("WPI Class III Water", "WPI eau classe III"),
    description: tr("Ozone/UV disinfection, membrane filtration, advanced process control, and regulatory QMS. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB).", "Désinfection à l’ozone/aux UV, filtration membranaire, contrôle avancé des procédés et système de gestion de la qualité réglementaire. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB)."),
    priceCAD: sharedPrice("wpi-class3-water"),
    examTypes: ["wpi-class3-water"],
    badge: "WPI",
    badgeColor: "#0E7490",
    color: "#0E7490",
    bg: "#ECFEFF",
    border: "#A5F3FC",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "BC / AB / SK / MB", "flashcards"],
  },
  {
    key: "wpi-class4-water",
    name: tr("WPI Class IV Water Treatment Practice Pass", "Accès aux exercices WPI de traitement de l’eau de classe IV"),
    shortName: tr("WPI Class IV Water", "WPI eau classe IV"),
    description: tr("Chief-operator level: advanced CT/disinfection, plant management, asset management, and emergency response. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB).", "Niveau exploitant en chef : calculs de CT/désinfection avancés, gestion d’usine, gestion des actifs et interventions d’urgence. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB)."),
    priceCAD: sharedPrice("wpi-class4-water"),
    examTypes: ["wpi-class4-water"],
    badge: "WPI",
    badgeColor: "#0E7490",
    color: "#0E7490",
    bg: "#ECFEFF",
    border: "#A5F3FC",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "BC / AB / SK / MB", "flashcards"],
  },
  {
    key: "wpi-class1-wastewater",
    name: tr("WPI Class I Wastewater Treatment Practice Pass", "Accès aux exercices WPI de traitement des eaux usées de classe I"),
    shortName: tr("WPI Class I Wastewater", "WPI eaux usées classe I"),
    description: tr("Primary & secondary treatment, solids handling, biosolids, lab monitoring, and safety. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB).", "Traitement primaire & secondaire, gestion des solides, biosolides, suivi en laboratoire et sécurité. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB)."),
    priceCAD: sharedPrice("wpi-class1-wastewater"),
    examTypes: ["wpi-class1-wastewater"],
    badge: "WPI",
    badgeColor: "#0E7490",
    color: "#0E7490",
    bg: "#ECFEFF",
    border: "#A5F3FC",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "BC / AB / SK / MB", "flashcards"],
  },
  {
    key: "wpi-class2-wastewater",
    name: tr("WPI Class II Wastewater Treatment Practice Pass", "Accès aux exercices WPI de traitement des eaux usées de classe II"),
    shortName: tr("WPI Class II Wastewater", "Eaux usées WPI de classe II"),
    description: tr("Nutrient removal, biosolids management, advanced treatment, and process control. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB).", "Élimination des nutriments, gestion des biosolides, traitement avancé et contrôle des procédés. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB)."),
    priceCAD: sharedPrice("wpi-class2-wastewater"),
    examTypes: ["wpi-class2-wastewater"],
    badge: "WPI",
    badgeColor: "#0E7490",
    color: "#0E7490",
    bg: "#ECFEFF",
    border: "#A5F3FC",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "BC / AB / SK / MB", "flashcards"],
  },
  {
    key: "wpi-class3-wastewater",
    name: tr("WPI Class III Wastewater Treatment Practice Pass", "Accès aux exercices WPI de classe III en traitement des eaux usées"),
    shortName: tr("WPI Class III Wastewater", "Eaux usées WPI de classe III"),
    description: tr("Advanced BNR, MBR, industrial pretreatment, biosolids, and regulatory compliance. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB).", "Élimination biologique avancée des nutriments, bioréacteurs à membranes, prétraitement industriel, biosolides et conformité réglementaire. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB)."),
    priceCAD: sharedPrice("wpi-class3-wastewater"),
    examTypes: ["wpi-class3-wastewater"],
    badge: "WPI",
    badgeColor: "#1D4ED8",
    color: "#1D4ED8",
    bg: "#EFF6FF",
    border: "#BFDBFE",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "BC / AB / SK / MB", "flashcards"],
  },
  {
    key: "wpi-class4-wastewater",
    name: tr("WPI Class IV Wastewater Treatment Practice Pass", "Accès aux exercices WPI de classe IV en traitement des eaux usées"),
    shortName: tr("WPI Class IV Wastewater", "Eaux usées WPI de classe IV"),
    description: tr("Chief-operator level: BNR & resource recovery, plant management, regulatory compliance, and emergency response. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB).", "Niveau opérateur en chef : élimination biologique des nutriments & récupération des ressources, gestion de l’usine, conformité réglementaire et interventions d’urgence. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB)."),
    priceCAD: sharedPrice("wpi-class4-wastewater"),
    examTypes: ["wpi-class4-wastewater"],
    badge: "WPI",
    badgeColor: "#6D28D9",
    color: "#6D28D9",
    bg: "#F5F3FF",
    border: "#C4B5FD",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "BC / AB / SK / MB", "flashcards"],
  },
  {
    key: "wpi-class1-water-dist",
    name: tr("WPI Class I Water Distribution Practice Pass", "Accès aux exercices WPI de classe I en distribution d’eau"),
    shortName: tr("WPI Class I Distribution", "Distribution WPI de classe I"),
    description: tr("Pipe materials, pressure & flow, chlorine residual, valve & hydrant operation. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB).", "Matériaux des conduites, pression & débit, chlore résiduel, manœuvre des vannes & des bornes d’incendie. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB)."),
    priceCAD: sharedPrice("wpi-class1-water-dist"),
    examTypes: ["wpi-class1-water-dist"],
    badge: "WPI",
    badgeColor: "#0369A1",
    color: "#0369A1",
    bg: "#E0F2FE",
    border: "#BAE6FD",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "BC / AB / SK / MB", "flashcards"],
  },
  {
    key: "wpi-class2-water-dist",
    name: tr("WPI Class II Water Distribution Practice Pass", "Accès aux exercices WPI de classe II en distribution d’eau"),
    shortName: tr("WPI Class II Distribution", "Distribution WPI de classe II"),
    description: tr("Hydraulic analysis, pressure zone design, water quality management, and cross-connection control. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB).", "Analyse hydraulique, conception des zones de pression, gestion de la qualité de l’eau et contrôle des raccordements croisés. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB)."),
    priceCAD: sharedPrice("wpi-class2-water-dist"),
    examTypes: ["wpi-class2-water-dist"],
    badge: "WPI",
    badgeColor: "#0F766E",
    color: "#0F766E",
    bg: "#F0FDFA",
    border: "#99F6E4",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "BC / AB / SK / MB", "flashcards"],
  },
  {
    key: "wpi-class3-water-dist",
    name: tr("WPI Class III Water Distribution Practice Pass", "Accès aux exercices WPI de classe III en distribution d’eau"),
    shortName: tr("WPI Class III Distribution", "Distribution WPI de classe III"),
    description: tr("Advanced hydraulic modelling, transmission main design, multi-zone systems, and SCADA. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB).", "Modélisation hydraulique avancée, conception des conduites d’adduction, réseaux multizones et SCADA. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB)."),
    priceCAD: sharedPrice("wpi-class3-water-dist"),
    examTypes: ["wpi-class3-water-dist"],
    badge: "WPI",
    badgeColor: "#1E40AF",
    color: "#1E40AF",
    bg: "#EFF6FF",
    border: "#BFDBFE",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "BC / AB / SK / MB", "flashcards"],
  },
  {
    key: "wpi-class4-water-dist",
    name: tr("WPI Class IV Water Distribution Practice Pass", "Accès aux exercices WPI de classe IV en distribution d’eau"),
    shortName: tr("WPI Class IV Distribution", "Distribution WPI de classe IV"),
    description: tr("Large-scale system management, asset management, DWQMS implementation, and regulatory compliance. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB).", "Gestion de réseaux de grande envergure, gestion des actifs, mise en œuvre de la norme DWQMS et conformité réglementaire. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB)."),
    priceCAD: sharedPrice("wpi-class4-water-dist"),
    examTypes: ["wpi-class4-water-dist"],
    badge: "WPI",
    badgeColor: "#4C1D95",
    color: "#4C1D95",
    bg: "#F5F3FF",
    border: "#DDD6FE",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "BC / AB / SK / MB", "flashcards"],
  },
  {
    key: "wpi-class1-water-coll",
    name: tr("WPI Class I Wastewater Collection Practice Pass", "Accès aux exercices WPI de classe I en collecte des eaux usées"),
    shortName: tr("WPI Class I Collection", "Collecte WPI de classe I"),
    description: tr("Collection system components, lift station operation, confined space safety, and basic hydraulics. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB).", "Composants des réseaux de collecte, exploitation des postes de relèvement, sécurité en espace clos et notions de base en hydraulique. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB)."),
    priceCAD: sharedPrice("wpi-class1-water-coll"),
    examTypes: ["wpi-class1-water-coll"],
    badge: "WPI",
    badgeColor: "#065F46",
    color: "#065F46",
    bg: "#ECFDF5",
    border: "#A7F3D0",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "BC / AB / SK / MB", "flashcards"],
  },
  {
    key: "wpi-class2-water-coll",
    name: tr("WPI Class II Wastewater Collection Practice Pass", "Accès aux exercices WPI de classe II en collecte des eaux usées"),
    shortName: tr("WPI Class II Collection", "Collecte WPI de classe II"),
    description: tr("Advanced collection design, lift station operations, system rehabilitation, and hydraulics. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB).", "Conception avancée des réseaux de collecte, exploitation des postes de relèvement, réhabilitation des réseaux et hydraulique. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB)."),
    priceCAD: sharedPrice("wpi-class2-water-coll"),
    examTypes: ["wpi-class2-water-coll"],
    badge: "WPI",
    badgeColor: "#1E3A5F",
    color: "#1E3A5F",
    bg: "#EFF6FF",
    border: "#BFDBFE",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "BC / AB / SK / MB", "flashcards"],
  },
  {
    key: "wpi-class3-water-coll",
    name: tr("WPI Class III Wastewater Collection Practice Pass", "Accès aux exercices WPI de classe III en collecte des eaux usées"),
    shortName: tr("WPI Class III Collection", "Collecte WPI de classe III"),
    description: tr("Complex system operations, SCADA, advanced pump station engineering, and hydraulic modelling. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB).", "Exploitation de réseaux complexes, SCADA, ingénierie avancée des stations de pompage et modélisation hydraulique. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB)."),
    priceCAD: sharedPrice("wpi-class3-water-coll"),
    examTypes: ["wpi-class3-water-coll"],
    badge: "WPI",
    badgeColor: "#7C3AED",
    color: "#7C3AED",
    bg: "#F5F3FF",
    border: "#DDD6FE",
    available: true,
    features: [tr("Timed mock exam", "Examen blanc chronométré"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "BC / AB / SK / MB", "flashcards"],
  },
  {
    key: "wpi-class4-water-coll",
    name: tr("WPI Class IV Wastewater Collection Practice Pass", "Accès aux exercices WPI de classe IV en collecte des eaux usées"),
    shortName: tr("WPI Class IV Collection", "Collecte WPI de classe IV"),
    description: "Original practice questions across five reviewed Collection areas. Designed around the published WPI Class IV Collection outline. Check your current exam edition and local requirements with your certifying authority.",
    priceCAD: sharedPrice("wpi-class4-water-coll"),
    examTypes: ["wpi-class4-water-coll"],
    badge: "WPI",
    badgeColor: "#7F1D1D",
    color: "#7F1D1D",
    bg: "#FEF2F2",
    border: "#FECACA",
    available: true,
    features: [tr("Timed mock with 100 scored questions", "Examen blanc chronométré de 100 questions notées"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "Flashcards", tr("Edition-aware study guidance", "Conseils d’étude adaptés à l’édition")],
  },
  {
    key: "us-class1-water",
    name: tr("US Class I Water Treatment Practice Pass", "Accès aux exercices de classe I en traitement de l’eau aux États-Unis"),
    shortName: tr("US Class I Water", "Eau de classe I aux États-Unis"),
    description: tr("Original practice questions across five reviewed treatment areas, written in US customary units against the WPI Class 1 Water Treatment Need-to-Know Criteria with cited public sources. Confirm your current requirements with your state certifying authority.", "Les exercices couvrent cinq domaines du traitement de l’eau, en unités américaines, selon les critères WPI de classe I. Vérifiez les exigences auprès de votre État."),
    priceCAD: sharedPrice("us-class1-water"),
    examTypes: ["us-class1-water"],
    badge: tr("United States", "États-Unis"),
    badgeColor: "#0E7490",
    color: "#0E7490",
    bg: "#ECFEFF",
    border: "#A5F3FC",
    available: true,
    features: [tr("Timed mock with 100 scored questions", "Examen blanc chronométré de 100 questions notées"), tr("US customary formula sheet", "Feuille de formules en unités usuelles américaines"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "Flashcards"],
  },
  {
    key: "us-texas-class-d-water",
    name: tr("Texas Class D Water Practice Pass", "Accès aux exercices de classe D sur l’eau au Texas"),
    shortName: tr("Texas Class D Water", "Eau de classe D au Texas"),
    description: tr("Original practice questions based on the public TCEQ Class D topic scope, with worked calculation steps and state-specific study context. Confirm your current requirements with TCEQ.", "Les exercices couvrent les sujets de classe D publiés par la TCEQ, avec calculs détaillés et contexte du Texas. Vérifiez les exigences auprès de la TCEQ."),
    priceCAD: sharedPrice("us-texas-class-d-water"),
    examTypes: ["us-texas-class-d-water"],
    badge: "Texas",
    badgeColor: "#7C3AED",
    color: "#7C3AED",
    bg: "#F5F3FF",
    border: "#DDD6FE",
    available: true,
    features: [tr("Governed timed mock", "Examen blanc chronométré et encadré"), tr("Texas-focused formula sheet", "Feuille de formules adaptée au Texas"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "Flashcards"],
  },
  {
    key: "us-class1-water-dist",
    name: tr("US Class I Water Distribution Practice Pass", "Accès aux exercices de classe I en distribution d’eau aux États-Unis"),
    shortName: tr("US Class I Distribution", "Distribution de classe I aux États-Unis"),
    description: tr("Original practice questions across four reviewed distribution areas, written in US customary units against the WPI Class 1 Water Distribution Need-to-Know Criteria with cited public sources. Confirm your current requirements with your state certifying authority.", "Les exercices couvrent quatre domaines de la distribution d’eau, en unités américaines, selon les critères WPI de classe I. Vérifiez les exigences auprès de votre État."),
    priceCAD: sharedPrice("us-class1-water-dist"),
    examTypes: ["us-class1-water-dist"],
    badge: tr("United States", "États-Unis"),
    badgeColor: "#1D4ED8",
    color: "#1D4ED8",
    bg: "#EFF6FF",
    border: "#BFDBFE",
    available: true,
    features: [tr("Timed mock with 100 scored questions", "Examen blanc chronométré de 100 questions notées"), tr("US customary formula sheet", "Feuille de formules en unités usuelles américaines"), tr("AI Tutor", "Tuteur IA"), tr("Score history", "Historique des résultats"), "Flashcards"],
  },
];


// ─── Checkout button ──────────────────────────────────────────────────────────
function CheckoutButton({
  productKey,
  label,
  disabled,
  style,
  province,
  jurisdiction,
  usCourseHref,
  usPricingSearch,
}: {
  productKey: string;
  label: string;
  disabled?: boolean;
  style?: React.CSSProperties;
  province?: "ontario" | "western" | "nova-scotia" | "unknown";
  jurisdiction?: "ON" | "BC" | "AB" | "SK" | "MB" | "NS";
  usCourseHref?: string;
  usPricingSearch?: string;
}) {
  const tr = useT();
  const referral = useReferralCheckout(productKey, undefined, Boolean(usPricingSearch));
  const trackProductSelection = trpc.funnelAnalytics.track.useMutation();
  const access = trpc.stripe.checkAccess.useQuery({ examType: productKey }, {
    enabled: Boolean(usCourseHref), retry: 1, staleTime: 30_000,
  });
  const inFlight = useRef(false);
  const [failed, setFailed] = useState(false);
  function checkoutFailed() {
    inFlight.current = false;
    setFailed(true);
  }
  const createSession = trpc.stripe.createCheckoutSession.useMutation({
    onSuccess: (data) => {
      if (data.url) window.location.href = data.url;
      else checkoutFailed();
    },
    onError: error => { referral.onError(error); checkoutFailed(); },
  });

  if (usCourseHref && access.data?.hasAccess) {
    return <Link href={usCourseHref}>{tr("You already have access. Open course →", "Vous avez déjà accès au cours. Ouvrir →")}</Link>;
  }
  if (usCourseHref && access.isError) {
    return <div role="alert">
      {tr("We could not verify your access.", "Impossible de vérifier votre accès.")}{" "}
      <button type="button" onClick={() => void access.refetch()}>{tr("Check access again", "Vérifier à nouveau")}</button>
    </div>;
  }
  if (usCourseHref && (access.isLoading || !access.data)) {
    return <p role="status">{tr("Checking existing course access…", "Vérification de votre accès au cours…")}</p>;
  }

  function handleClick() {
    if (disabled || createSession.isPending || inFlight.current || !referral.ready()) return;
    inFlight.current = true;
    setFailed(false);
    const attribution = {
      ...getMarketingAttribution("/pricing"),
      ...(province ? { province } : {}),
    };
    trackProductSelection.mutate({
      event: "product_selected",
      productKey,
      visitorId: getAnonymousAnalyticsId(),
      ...attribution,
    });
    createSession.mutate({
      productKey,
      ...referral.payload,
      ...sharedWpiCheckoutSelection(productKey, usPricingSearch),
      locale: currentSiteLanguage(),
      province: jurisdiction,
      visitorId: getAnonymousAnalyticsId(),
      analyticsContext: {
        ...attribution,
        surface: "pricing",
      },
    });
  }

  const busy = createSession.isPending || inFlight.current;
  return (
    <>
      {!disabled && referral.notice}
      <button
        type="button"
        onClick={handleClick}
        disabled={disabled || busy || referral.disabled}
        aria-busy={busy}
        style={{
          padding: "11px 0",
          borderRadius: 10,
          background: disabled
            ? "#E2E8F0"
            : "linear-gradient(135deg, #1D4ED8, #0E7490)",
          color: disabled ? "#94A3B8" : "#fff",
          border: "none",
          fontSize: 13,
          fontWeight: 700,
          cursor: disabled ? "not-allowed" : "pointer",
          fontFamily: "inherit",
          width: "100%",
          transition: "opacity 0.15s",
          opacity: createSession.isPending ? 0.7 : 1,
          minHeight: 44,
          whiteSpace: "normal",
          ...style,
        }}
      >
        {busy ? tr("Opening secure checkout…", "Ouverture de la page de paiement sécurisé…") : disabled ? tr("Coming Soon", "Bientôt disponible") : referral.action ?? label}
      </button>
      {failed && <p role="alert">{tr("Checkout could not open. Please try again.", "Impossible d’ouvrir le paiement. Veuillez réessayer.")}</p>}
    </>
  );
}

// ─── Subscription Checkout Button ──────────────────────────────────────────
function SubscriptionCheckoutButton({
  tier,
  province,
  label,
  priceLabel,
  currency = "cad",
}: {
  tier: SubscriptionTier;
  province: SubscriptionProvince;
  label: string;
  priceLabel: string;
  currency?: "cad" | "usd";
}) {
  const tr = useT();
  const [showModal, setShowModal] = useState(false);
  const createSubscription = trpc.stripe.createSubscriptionCheckout.useMutation({
    onSuccess: (data) => {
      if (data.url) {
        window.location.href = data.url;
      }
    },
    onError: (err) => {
      console.error("[Subscription Checkout] Error:", err);
      alert(tr("Something went wrong. Please try again.", "Une erreur s’est produite. Veuillez réessayer."));
    },
  });

  function handleContactSubmit(contact: { name: string; email: string; phone: string }) {
    try { localStorage.setItem("echelon_trial_email", contact.email); } catch {}
    // Read UTM params and referral source from URL search params
    const sp = new URLSearchParams(window.location.search);
    const utmSource = sp.get("utm_source") ?? undefined;
    const utmMedium = sp.get("utm_medium") ?? undefined;
    const utmCampaign = sp.get("utm_campaign") ?? undefined;
    const referralSource = sp.get("ref") ?? document.referrer?.split("/")[2] ?? undefined;
      createSubscription.mutate({
        tier,
        province,
        email: contact.email,
        name: contact.name,
        phone: contact.phone,
        utmSource,
        utmMedium,
        utmCampaign,
        referralSource,
        currency,
      });
  }

  // priceLabel is passed in from the parent (province-aware)

  return (
    <>
      {showModal && (
        <CheckoutContactModal
          productName={label}
          priceLabel={priceLabel}
          prefillEmail={(() => { try { return localStorage.getItem("echelon_trial_email") ?? ""; } catch { return ""; } })()}
          onSubmit={handleContactSubmit}
          onClose={() => setShowModal(false)}
          isLoading={createSubscription.isPending}
        />
      )}
      <button
        onClick={() => setShowModal(true)}
        disabled={createSubscription.isPending}
        style={{
          padding: "11px 0",
          borderRadius: 10,
          background: "linear-gradient(135deg, #7C3AED, #4F46E5)",
          color: "#fff",
          border: "none",
          fontSize: 13,
          fontWeight: 700,
          cursor: createSubscription.isPending ? "wait" : "pointer",
          fontFamily: "inherit",
          width: "100%",
          opacity: createSubscription.isPending ? 0.7 : 1,
          marginTop: "auto",
        }}
      >
        {createSubscription.isPending ? "Redirecting…" : label}
      </button>
    </>
  );
}

// ─── Province config for the selector ───────────────────────────────────────
const PROVINCES = (tr: ReturnType<typeof useT>) => [
  { code: "ON", name: "Ontario", flag: "🍁", certBody: "MOECP / OWWCO", framework: "ontario" },
  { code: "BC", name: tr("British Columbia", "Colombie-Britannique"), flag: "🏔️", certBody: "EOCP", framework: "wpi" },
  { code: "AB", name: "Alberta", flag: "🛢️", certBody: "AWWOA", framework: "wpi" },
  { code: "SK", name: "Saskatchewan", flag: "🌾", certBody: "SAHO", framework: "wpi" },
  { code: "MB", name: "Manitoba", flag: "🦬", certBody: "MWWA", framework: "wpi" },
  { code: "NS", name: tr("Nova Scotia", "Nouvelle-Écosse"), flag: "🌊", certBody: "NSECC", framework: "wpi" },
] as const;

type ProvinceCode = ReturnType<typeof PROVINCES>[number]["code"];

// Province-specific label overrides for WPI provinces
const WPI_WATER_LABELS = (tr: ReturnType<typeof useT>) : Record<string, { shortName: string; description: string; badge?: string }> => ({
  "oit": {
    shortName: "OIT",
    description: tr("Operator-in-Training — foundation water/wastewater treatment, safety, and provincial regulations.", "Opérateur en formation — bases du traitement de l’eau/des eaux usées, sécurité et réglementation provinciale."),
  },
  "class1-water": {
    shortName: tr("Level I / Class I", "Niveau I / Classe I"),
    description: tr("Treatment process, equipment O&M, lab analysis, and source water. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB).", "Procédé de traitement, exploitation et entretien des équipements, analyses de laboratoire et eau de source d’approvisionnement. EOCP (BC), AWWOA (AB), SAHO (SK), MWWA (MB)."),
    badge: "WPI",
  },
  "class2-water": {
    shortName: tr("Level II / Class II", "Niveau II / Classe II"),
    description: tr("WPI Class II Water Treatment — advanced treatment processes, membrane filtration, and process troubleshooting.", "Traitement de l’eau WPI de classe II — procédés de traitement avancés, filtration membranaire et dépannage des procédés."),
    badge: "WPI",
  },
  "class3-water": {
    shortName: tr("Level III / Class III", "Niveau III / Classe III"),
    description: tr("WPI Class III Water Treatment — senior operator level: LSI, CT values, membranes, lime softening, and advanced process control.", "Traitement de l’eau WPI de classe III — niveau opérateur principal : LSI, valeurs CT, membranes, adoucissement à la chaux et contrôle avancé des procédés."),
    badge: "WPI",
  },
  "class4-water": {
    shortName: tr("Level IV / Class IV", "Niveau IV / Classe IV"),
    description: tr("WPI Class IV Water Treatment — chief operator level: full system management, regulatory leadership, and strategic operations.", "Traitement de l’eau WPI de classe IV — niveau opérateur en chef : gestion complète du réseau, leadership en matière de réglementation et exploitation stratégique."),
    badge: "WPI",
  },
  "class1-ww": {
    shortName: tr("Level I / Class I WW", "Niveau I / Classe I EU"),
    description: tr("WPI Class I Wastewater Treatment — collection systems, basic treatment, and provincial regulations.", "Traitement des eaux usées WPI de classe I — réseaux de collecte, traitement de base et réglementation provinciale."),
    badge: "WPI",
  },
  "class2-ww": {
    shortName: tr("Level II / Class II WW", "Niveau II / Classe II EU"),
    description: tr("WPI Class II Wastewater Treatment — activated sludge, nutrient removal, and advanced secondary treatment.", "Traitement des eaux usées WPI de classe II — boues activées, élimination des nutriments et traitement secondaire avancé."),
    badge: "WPI",
  },
  "class3-ww": {
    shortName: tr("Level III / Class III WW", "Niveau III / Classe III EU"),
    description: tr("WPI Class III Wastewater Treatment — advanced biological treatment, BNR, and biosolids management.", "Traitement des eaux usées WPI de classe III — traitement biologique avancé, élimination biologique des nutriments (BNR) et gestion des biosolides."),
    badge: "WPI",
  },
  "class4-ww": {
    shortName: tr("Level IV / Class IV WW", "Niveau IV / Classe IV EU"),
    description: tr("WPI Class IV Wastewater Treatment — plant superintendent level: BNR, MBR, biosolids, regulatory compliance.", "Traitement des eaux usées WPI de classe IV — niveau de surintendant d’usine : BNR, MBR, biosolides, conformité réglementaire."),
    badge: "WPI",
  },
});

// ─── Responsive styles injected once ────────────────────────────────────────
const PRICING_STYLES = `
  .pricing-page { font-family: 'Sora', sans-serif; background: #F8FAFC; min-height: 100vh; }

  /* Nav */
  .pricing-nav {
    position: sticky; top: 0; z-index: 100;
    background: rgba(255,255,255,0.97);
    border-bottom: 1px solid #E2E8F0;
    padding: 0 24px; height: 60px;
    display: flex; align-items: center; justify-content: space-between;
    backdrop-filter: blur(8px);
  }
  .pricing-nav-logo { display: flex; align-items: center; gap: 10px; cursor: pointer; text-decoration: none; }
  .pricing-nav-logo span { font-weight: 800; font-size: 16px; color: #0F172A; letter-spacing: -0.3px; }
  .pricing-nav-actions { display: flex; gap: 12px; align-items: center; }
  .pricing-nav-back { color: #475569; font-size: 13px; font-weight: 600; cursor: pointer; white-space: nowrap; }
  .pricing-nav-cta {
    padding: 7px 18px; border-radius: 8px;
    background: linear-gradient(135deg, #1D4ED8, #0E7490);
    color: #fff; border: none; font-size: 13px; font-weight: 700;
    cursor: pointer; font-family: inherit; white-space: nowrap;
  }

  /* Hero */
  .pricing-hero {
    background: linear-gradient(135deg, #0F172A 0%, #1E3A5F 50%, #0E7490 100%);
    padding: 64px 24px 56px; text-align: center;
  }
  .pricing-hero-badge {
    display: inline-block;
    background: rgba(255,255,255,0.12); border: 1px solid rgba(255,255,255,0.2);
    border-radius: 20px; padding: 5px 16px;
    color: #7DD3FC; font-size: 12px; font-weight: 700;
    letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 20px;
  }
  .pricing-hero h1 {
    font-size: clamp(26px, 5vw, 48px); font-weight: 900; color: #fff;
    margin: 0 0 16px; letter-spacing: -1px; line-height: 1.15;
  }
  .pricing-hero p {
    font-size: 16px; color: #94A3B8; max-width: 520px;
    margin: 0 auto 20px; line-height: 1.6;
  }

  /* Province selector */
  .province-selector { margin-bottom: 28px; }
  .province-selector-label {
    font-size: 12px; color: rgba(255,255,255,0.55); margin-bottom: 10px;
    font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase;
  }
  .province-pills { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
  .province-pill {
    padding: 8px 14px; border-radius: 10px; cursor: pointer;
    font-size: 13px; font-family: inherit;
    display: flex; align-items: center; gap: 6px;
  }
  .province-wpi-tag {
    background: rgba(125,211,252,0.2); color: #7DD3FC;
    font-size: 12px; font-weight: 700; padding: 1px 6px;
    border-radius: 8px; letter-spacing: 0.04em;
  }
  .province-wpi-note {
    margin-top: 12px; display: inline-block;
    background: rgba(125,211,252,0.1); border: 1px solid rgba(125,211,252,0.3);
    border-radius: 10px; padding: 8px 16px; font-size: 12px; color: #7DD3FC;
  }

  /* Price list: every price in view as soon as the page opens */
  .pricing-price-list {
    max-width: 720px; margin: 0 auto 20px; padding: 16px 18px 14px; text-align: left;
    background: #fff; border: 1px solid #C7D9EF; border-radius: 8px;
  }
  .pricing-price-list h2 { margin: 0 0 4px; font-size: 19px; font-weight: 800; color: #0F172A; }
  .pricing-price-list ul { list-style: none; margin: 0; padding: 0; }
  .pricing-price-list li {
    display: grid; grid-template-columns: 5.5rem minmax(0, 1fr); gap: 4px 12px; align-items: start;
    padding: 10px 0; border-top: 1px solid #E2E8F0;
  }
  .pricing-price-list li:first-child { border-top: 0; }
  .pricing-price-amount {
    font-family: Manrope, Arial, sans-serif; font-size: 20px; font-weight: 800; color: #0F172A;
    line-height: 44px; font-variant-numeric: tabular-nums; white-space: nowrap;
  }
  .pricing-price-courses { display: flex; flex-wrap: wrap; gap: 8px; }
  .pricing-price-courses button {
    min-height: 44px; padding: 8px 12px; border: 1.5px solid #627D98; border-radius: 6px;
    background: #fff; color: #0F172A; font-family: inherit; font-size: 15px; font-weight: 600;
    line-height: 1.25; text-align: left; cursor: pointer;
  }
  .pricing-price-courses button:hover:not(:disabled) { border-color: #1757B8; background: #EAF2FC; }
  .pricing-price-courses button:disabled { cursor: default; border-color: #E2E8F0; background: #F8FAFC; color: #475569; }
  .pricing-price-alert { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; margin: 0 0 14px; padding: 12px 16px; border: 1px solid #F3D9A4; border-radius: 12px; background: #FFFBEB; text-align: left; }
  .pricing-price-alert p { flex: 1 1 16rem; margin: 0; color: #713F12; font-size: 14px; line-height: 1.5; }
  .pricing-price-alert button { min-height: 44px; padding: 8px 18px; border: 1.5px solid #1757B8; border-radius: 10px; background: #fff; color: #10458F; font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; }
  .pricing-price-alert button:disabled { cursor: default; opacity: .7; }
  .pricing-price-courses button[aria-pressed="true"] {
    border-color: #1757B8; background: #E3EFFD; color: #10458F; box-shadow: inset 0 0 0 1px #1757B8;
  }
  .pricing-hero .pricing-price-note { margin: 10px 0 0; max-width: none; font-size: 14px; line-height: 1.5; text-align: left; }
  .pricing-hero .pricing-price-note a { font-weight: 700; }
  .pricing-hero .province-wpi-note { font-size: 14px; }
  .pricing-hero p a, .pricing-hero .province-wpi-note a { text-decoration: underline; text-underline-offset: 3px; }
  @media (max-width: 560px) {
    .pricing-price-list li { grid-template-columns: minmax(0, 1fr); gap: 6px; }
    .pricing-price-amount { line-height: 1.3; }
  }

  /* Content area */
  .pricing-content { max-width: 1100px; margin: 0 auto; padding: 48px 20px 80px; }

  /* Section headers */
  .section-header { display: flex; align-items: center; gap: 12px; margin-bottom: 24px; flex-wrap: wrap; }
  .section-header h2 { font-size: 20px; font-weight: 800; color: #0F172A; margin: 0; }
  .section-bar { width: 4px; height: 28px; border-radius: 4px; flex-shrink: 0; }
  .section-badge {
    font-size: 11px; font-weight: 700; padding: 3px 10px;
    border-radius: 20px; border-width: 1px; border-style: solid;
  }

  /* Product grids — responsive */
  .product-grid-5 {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 16px;
  }
  .product-grid-4 {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 16px;
  }
  .product-grid-1 {
    display: grid;
    grid-template-columns: minmax(0, 320px);
    gap: 16px;
    justify-content: center;
  }

  /* Trust grid */
  .trust-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
    gap: 16px; max-width: 900px; margin: 0 auto;
  }


  /* ── Tablet: 2–3 columns ── */
  @media (max-width: 900px) {
    .product-grid-5 { grid-template-columns: repeat(3, 1fr); }
    .product-grid-4 { grid-template-columns: repeat(2, 1fr); }
  }

  /* ── Small mobile: force 1-col subscription grid ── */
  @media (max-width: 480px) {
    .pricing-sub-grid { grid-template-columns: 1fr !important; }
  }

  /* ── Mobile: 1 column ── */
  @media (max-width: 600px) {
    .pricing-nav { padding: 0 16px; }
    .pricing-nav-logo span { font-size: 14px; }
    .pricing-nav-back { display: none; }

    .pricing-hero { padding: 40px 16px 36px; }
    .pricing-hero p { font-size: 14px; }

    .province-pill { padding: 7px 10px; font-size: 12px; }
    .province-wpi-note { font-size: 11px; padding: 6px 12px; text-align: left; }

    .pricing-content { padding: 28px 16px 60px; }

    .product-grid-5 { grid-template-columns: 1fr; gap: 12px; }
    .product-grid-4 { grid-template-columns: 1fr; gap: 12px; }
    .product-grid-1 { grid-template-columns: 1fr; }

    .trust-grid { grid-template-columns: repeat(2, 1fr); }

    .section-header h2 { font-size: 17px; }
  }
`;

// ─── Main Pricing Page ────────────────────────────────────────────────────────
/** Seat calculator for Teams All-Access — shows graduated pricing */
function TeamSeatCalculator() {
  const tr = useT();
  const [seats, setSeats] = useState(10);
  const [term, setTerm] = useState<6 | 12>(12);
  const period = term === 6 ? tr("/6 months", "/6 mois") : tr("/year", "/an");

  // Delegated to the shared catalogue so this page, the Teams page and the
  // Stripe checkout can never quote three different numbers again.
  const totalCents = getTeamTotalPriceCents("ontario", "all-access", seats, term);
  const perSeatAvg = getTeamEffectiveSeatPriceCents("ontario", "all-access", seats, term);
  const effectiveDiscountPct = getTeamEffectiveDiscountPct("ontario", "all-access", seats, term);
  const savings = getTeamSavingsCents("ontario", "all-access", seats, term);
  const annualSingle = teamCad(getTeamBasePriceCents("ontario", "stream-water"));
  const annualAll = teamCad(getTeamBasePriceCents("ontario", "all-access"));
  const sixMonth = teamCad(getTeamBasePriceCents("ontario", "all-access", 6));

  return (
    <section style={{ maxWidth: 860, margin: "0 auto 52px", padding: 28, borderRadius: 18, background: "linear-gradient(135deg, #0F172A 0%, #1E3A5F 100%)", color: "#fff" }}>
      <div style={{ textAlign: "center" }}>
        <h2 style={{ fontSize: 25, margin: "0 0 6px", fontWeight: 900 }}>{tr("Choose Your Team Plan", "Choisissez votre forfait d’équipe")}</h2>
        <p style={{ maxWidth: 560, margin: "0 auto 20px", color: "#CBD5E1", fontSize: 14, lineHeight: 1.6 }}>
          {tr("Choose a course for each operator or subscribe to a stream plan for six or twelve months.", "Choisissez un cours par opérateur ou un abonnement de six ou douze mois.")}
        </p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 12, margin: "0 auto 26px", maxWidth: 820 }}>
        <div style={{ padding: 18, borderRadius: 14, background: "rgba(20,184,166,0.12)", border: "1px solid rgba(45,212,191,0.35)" }}>
          <div style={{ color: "#5EEAD4", fontSize: 12, fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.08em" }}>Teams Flex</div>
          <div style={{ marginTop: 7, fontSize: 18, fontWeight: 850 }}>{tr("One operator · one course", "Un opérateur · un cours")}</div>
          <p style={{ color: "#CBD5E1", fontSize: 13, lineHeight: 1.55, margin: "8px 0 0" }}>{tr(`Each pass gives one operator 6 months of access from activation. One-time payment, no five-seat minimum. From CA$${flexFrom} for Ontario OIT.`, `Chaque laissez-passer donne à un opérateur 6 mois d’accès dès l’activation. Paiement unique, sans minimum de cinq places. À partir de ${flexFrom} $ CA pour le cours OIT en Ontario.`)}</p>
          <div style={{ color: "#99F6E4", fontSize: 12, fontWeight: 750, marginTop: 10 }}>{tr("Best for a specific exam or mixed certification cohort.", "Idéal pour un examen précis ou un groupe visant différentes certifications.")}</div>
        </div>
        <div style={{ padding: 18, borderRadius: 14, background: "rgba(56,189,248,0.12)", border: "1px solid rgba(125,211,252,0.4)" }}>
          <div style={{ color: "#BAE6FD", fontSize: 12, fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.08em" }}>{tr("Teams 6-Month", "Équipes 6 mois")}</div>
          <div style={{ marginTop: 7, fontSize: 18, fontWeight: 850 }}>{tr("All four streams", "Les quatre volets")}</div>
          <p style={{ color: "#CBD5E1", fontSize: 13, lineHeight: 1.55, margin: "8px 0 0" }}>{tr(`${sixMonth} per operator for six months. Five-seat minimum. Renews every six months until cancelled.`, `${sixMonth} par opérateur pour six mois. Cinq licences minimum. Renouvellement tous les six mois jusqu’à l’annulation.`)}</p>
          <div style={{ color: "#BAE6FD", fontSize: 12, fontWeight: 750, marginTop: 10 }}>{tr("For operators preparing for multiple exams.", "Pour les opérateurs qui préparent plusieurs examens.")}</div>
        </div>
        <div style={{ padding: 18, borderRadius: 14, background: "rgba(59,130,246,0.14)", border: "1px solid rgba(96,165,250,0.4)" }}>
          <div style={{ color: "#93C5FD", fontSize: 12, fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.08em" }}>{tr("Teams Annual", "Équipes annuel")}</div>
          <div style={{ marginTop: 7, fontSize: 18, fontWeight: 850 }}>{tr("One operator · one stream or all streams", "Un opérateur · un volet ou tous les volets")}</div>
          <p style={{ color: "#CBD5E1", fontSize: 13, lineHeight: 1.55, margin: "8px 0 0" }}>{tr(`New plans cost ${annualSingle} for one stream or ${annualAll} for All Streams per operator per year. Five-seat minimum. Renews annually until cancelled.`, `Pour les nouveaux forfaits, comptez ${annualSingle} pour un volet ou ${annualAll} pour tous les volets par opérateur et par année. Minimum de cinq licences. Renouvellement annuel jusqu’à l’annulation.`)}</p>
          <div style={{ color: "#BFDBFE", fontSize: 12, fontWeight: 750, marginTop: 10 }}>{tr("Best for ongoing workforce development.", "Idéal pour le perfectionnement continu du personnel.")}</div>
        </div>
      </div>

      <div style={{ textAlign: "center", borderTop: "1px solid rgba(148,163,184,0.25)", paddingTop: 22, marginBottom: 18 }}>
        <h3 style={{ fontSize: 20, margin: "0 0 5px", fontWeight: 850 }}>{tr("Estimate an All Streams plan", "Estimez le coût d’un forfait tous volets")}</h3>
        <p style={{ margin: 0, color: "#5B6B82", fontSize: 13 }}>{tr("Graduated discounts apply only to seats inside each volume band.", "Les rabais progressifs s’appliquent uniquement aux places comprises dans chaque tranche de volume.")}</p>
      </div>

      <div role="group" aria-label={tr("Billing period", "Période de facturation")} className="mb-5 flex flex-wrap justify-center gap-2">
        {([6, 12] as const).map(n => <button type="button" key={n} aria-pressed={term === n} onClick={() => setTerm(n)} className="min-h-11 cursor-pointer rounded-lg border border-blue-300/50 px-4 py-2 text-sm font-semibold aria-pressed:bg-white aria-pressed:text-blue-950">{tr(`${n} months`, `${n} mois`)}</button>)}
      </div>
      {/* Seat slider */}
      <div style={{ maxWidth: 480, margin: "0 auto 24px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
          <label style={{ fontSize: 13, color: "#5B6B82", fontWeight: 700 }}>{tr("Operators", "Opérateurs")}</label>
          <span style={{ fontSize: 28, fontWeight: 900, color: "#fff" }}>{seats}</span>
        </div>
        <input
          type="range"
          aria-label={tr("Operators", "Opérateurs")}
          min={5}
          max={100}
          value={seats}
          onChange={(e) => setSeats(Number(e.target.value))}
          style={{ width: "100%", accentColor: "#2563EB", cursor: "pointer" }}
        />
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#5B6B82", marginTop: 4 }}>
          <span>5 (minimum)</span>
          <span>100</span>
        </div>
      </div>

      {/* Pricing result */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12, maxWidth: 520, margin: "0 auto 20px" }}>
        <div style={{ padding: "14px 16px", borderRadius: 12, background: "rgba(255,255,255,0.06)", textAlign: "center" }}>
          <div style={{ fontSize: 11, color: "#5B6B82", fontWeight: 700, marginBottom: 4 }}>{tr("Average Per Operator", "Moyenne par opérateur")}</div>
          <div style={{ fontSize: 22, fontWeight: 900, color: "#fff" }}>{teamCad(perSeatAvg)}</div>
          <div style={{ fontSize: 11, color: "#5B6B82" }}>{period}</div>
        </div>
        <div style={{ padding: "14px 16px", borderRadius: 12, background: "rgba(255,255,255,0.06)", textAlign: "center" }}>
          <div style={{ fontSize: 11, color: "#5B6B82", fontWeight: 700, marginBottom: 4 }}>Total</div>
          <div style={{ fontSize: 22, fontWeight: 900, color: "#fff" }}>{teamCad(totalCents)}</div>
          <div style={{ fontSize: 11, color: "#5B6B82" }}>{period}</div>
        </div>
        {savings > 0 && (
          <div style={{ padding: "14px 16px", borderRadius: 12, background: "rgba(34,197,94,0.12)", textAlign: "center" }}>
            <div style={{ fontSize: 11, color: "#4ADE80", fontWeight: 700, marginBottom: 4 }}>{tr("You Save", "Vous économisez")}</div>
            <div style={{ fontSize: 22, fontWeight: 900, color: "#4ADE80" }}>{teamCad(savings)}</div>
            <div style={{ fontSize: 11, color: "#5B6B82" }}>{tr("vs. list price", "par rapport au prix courant")}</div>
          </div>
        )}
      </div>

      {effectiveDiscountPct > 0 && (
        <p style={{ margin: "-8px auto 18px", maxWidth: 560, color: "#CBD5E1", fontSize: 12, lineHeight: 1.55, textAlign: "center" }}>
          Your blended order discount is {effectiveDiscountPct}%. Earlier seats keep their original band price as more operators are added.
        </p>
      )}

      {/* Volume bands */}
      <div style={{ display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap", marginBottom: 20 }}>
        {[tr("Seats 1–9: list price", "Places 1–9 : prix courant"), tr("Seats 10–24: 10% off those seats", "Places 10–24 : 10% de rabais sur ces places"), tr("Seats 25–49: 15% off those seats", "Places 25–49 : 15% de rabais sur ces places"), tr("Seats 50+: 20% off those seats", "Places 50+ : 20% de rabais sur ces places")].map((text) => (
          <span key={text} style={{ padding: "6px 10px", borderRadius: 20, background: "rgba(255,255,255,0.08)", color: "#E2E8F0", fontSize: 11, fontWeight: 700 }}>{text}</span>
        ))}
      </div>

      {/* Course Passes note + CTA */}
      <div style={{ textAlign: "center" }}>
        <p style={{ margin: "0 0 16px", color: "#5B6B82", fontSize: 13 }}>
          {tr("Need targeted exam prep instead?", "Vous cherchez plutôt une préparation ciblée à un examen?")} <strong style={{ color: "#E2E8F0" }}>{tr("Teams Flex Course Passes", "Les accès aux cours Teams Flex")}</strong> {tr(`start at CA$${flexFrom} per operator for 6 months.`, `sont offerts à partir de ${flexFrom} $ CA par opérateur pour 6 mois.`)}
        </p>
        <Link href={`/teams?plan=${term === 6 ? "six-month" : "annual"}&seats=${seats}`} style={{ display: "inline-block", cursor: "pointer", fontFamily: "inherit", borderRadius: 10, padding: "13px 22px", background: "linear-gradient(135deg, #2563EB, #14B8A6)", color: "#fff", fontSize: 14, fontWeight: 800, textDecoration: "none" }}>{tr("Build a Team Plan →", "Créez un forfait d’équipe →")}</Link>
      </div>
    </section>
  );
}

export default function Pricing() {
  const tr = useT();
  const { region: geoRegion, isUS } = useGeoRegion();
  // The validated URL is authoritative, including reload and browser Back.
  const pricingSearch = new URLSearchParams(useSearch());
  const { province: savedProvince } = useProvince();
  const [, navigate] = useLocation();
  // A direct visit to the US domain should open its catalogue. Explicit Canadian
  // links, including a selected province, keep their original jurisdiction.
  const host = typeof window === "undefined" ? undefined : hostnameFromAuthority(window.location.host);
  const requestedKey = requestedPricingKey(pricingSearch);
  if (siteForHostname(host)?.region === "US" && !pricingSearch.has("country") &&
      !pricingSearch.has("province") && !pricingSearch.has("tab") &&
      (!requestedKey || requestedKey.startsWith("us-") || requestedKey.startsWith("wpi-"))) {
    pricingSearch.set("country", "US");
  }
  if (!pricingSearch.has("province") && pricingSearch.get("country") !== "US" && savedProvince === "ns") {
    pricingSearch.set("province", "NS");
  }
  // Never present one of several conflicting state parameters as verified.
  if (pricingSearch.getAll("state").length > 1) pricingSearch.set("state", "");
  const searchString = pricingSearch.toString();
  const pricingSelection = readPricingSelection(searchString);
  const selectedProvince = pricingSelection.province;
  const isWpi = selectedProvince !== "ON";
  const usStudyContext = readUSStudyContext(searchString);
  const isUSPreparation = usStudyContext.isUS && isWpi && selectedProvince !== "NS";
  const pricingState = isUSPreparation && getStateByCode(usStudyContext.state?.code);
  useUSExamSchedule(pricingState ? pricingState.code : undefined);
  const localGrade = (key: string) => pricingState && usLocalExamLabel(pricingState, resolveCourseKey(key));
  const invalidUSState = isUSPreparation && new URLSearchParams(searchString).has("state") && !usStudyContext.state;
  const discovery = regionalDiscoverySearch("/pricing", searchString);
  const teamsHref = isUSPreparation ? `/us/teams${discovery}` : "/teams";
  const texas = usStudyContext.state?.code === "TX";
  // BC is a legacy WPI routing default, not a US learner's certifying authority.
  const provinceInfo = PROVINCES(tr).find(p => p.code === selectedProvince)!;
  const funnelAnalytics = trpc.funnelAnalytics.track.useMutation();
  const basePricingAttribution = getMarketingAttribution("/pricing");
  const pricingAttribution = {
    ...basePricingAttribution,
    province: isUSPreparation || isUS ? ("unknown" as const) : basePricingAttribution.province,
  };
  usePageMeta({
    title: tr("Pricing — Echelon Institute", "Tarifs — Echelon Institute"),
    path: isUSPreparation ? "/us/courses" : "/pricing",
    description: isUSPreparation
      ? tr("Choose a US exam pass in USD, including shared WPI courses. Check your state’s exam requirements before buying.", "Choisissez un cours de préparation aux examens américains en USD, y compris les cours WPI communs. Vérifiez les exigences de votre État avant l’achat.")
      : isUS
      ? tr("Affordable Practice Passes for US water and wastewater operators. WPI Class I–IV, all 4 streams. Start free.", "Accès abordables à la pratique pour les opérateurs en eau potable et en eaux usées aux États-Unis. WPI de classe I–IV, les 4 filières. Commencez gratuitement.")
      : tr("Affordable Practice Passes for every Canadian water and wastewater operator certification level. OIT, Class 1–4 Water, Class 1–4 Wastewater, and WQA.", "Accès abordables à la pratique pour tous les niveaux de certification des opérateurs en eau potable et en eaux usées au Canada. OIT, eau potable de classe 1–4, eaux usées de classe 1–4 et WQA."),
  });

  const derivedSubProvince: SubscriptionProvince = isWpi ? "western" : "ontario";
  const [subProvinceOverride, setSubProvinceOverride] = useState<SubscriptionProvince | null>(null);
  const subProvince = subProvinceOverride ?? derivedSubProvince;

  useEffect(() => {
    funnelAnalytics.mutate({ event: "pricing_viewed", visitorId: getAnonymousAnalyticsId(), ...pricingAttribution });
  // A single page-view event is intentional; mutation identity is not a dependency.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleProvinceSelect = (code: ProvinceCode) => {
    const requested = pricingSelection.requestedProductKey;
    const sameFamily = (selectedProvince === "ON") === (code === "ON");
    navigate(buildPricingHref(sameFamily ? requested : "", code, searchString));
    setSubProvinceOverride(null);
  };

  const handleSubProvinceSelect = (p: SubscriptionProvince) => {
    setSubProvinceOverride(p);
  };

  const [showIndividual, setShowIndividual] = useState(true);
  const [buyerType, setBuyerType] = useState<"individual" | "team">("individual");
  const [individualModel, setIndividualModel] = useState<"course" | "allAccess" | null>(null);
  const [selectedAnnualTier, setSelectedAnnualTier] = useState<SubscriptionTier | "">("");
  const [showCourseLaunchNotify, setShowCourseLaunchNotify] = useState(false);

  // Active subscriptions — used to show tr("Your Current Plan", "Votre forfait actuel") badge
  // Works for both OAuth users (isAuthenticated) and verified email-session users (OTP login)
  const { user, isAuthenticated } = useAuth();
  const { data: mySubsData } = trpc.stripe.getMySubscriptions.useQuery(
    undefined,
    { enabled: !!isAuthenticated }
  );
  const { data: emailSubsData } = trpc.stripe.getMySubscriptionsForEmailSession.useQuery(
    undefined,
    { enabled: !isAuthenticated } // only call when OAuth user is not present
  );
  const activeSubs = mySubsData?.subscriptions ?? emailSubsData?.subscriptions ?? [];
  // Build a Set of "tier:province" keys for O(1) lookup
  const activePlanKeys = new Set(
    activeSubs.map(s => `${s.tier}:${s.province}`)
  );
  const commercialAvailability = trpc.stripe.getCommercialAvailability.useQuery(undefined, {
    staleTime: 60_000,
  });
  // Only the live response authorizes checkout; dated counts never do.
  const liveQuestionCounts = useMemo(
    () => new Map((commercialAvailability.isError ? [] : commercialAvailability.data?.products ?? [])
      .map((product) => [product.key, product.questionCount] as const)),
    [commercialAvailability.data?.products, commercialAvailability.isError],
  );
  const liveProductKeys = useMemo(() => new Set(liveQuestionCounts.keys()), [liveQuestionCounts]);
  // Offer only courses with a price in the selected catalogue.
  const tradeOf = (key: string) => tradeForCourse(key) ?? "water";
  // A link to one course opens its trade. Everyone else starts with water, which most visitors want.
  // A US trade course is sold from its own course page, so its trade never opens here.
  const trade = !isUSPreparation && pricingSelection.requestedProductKey ? tradeOf(pricingSelection.requestedProductKey) : "water";
  const isWater = trade === "water";
  const offeredInContext = (key: string) => inMarket(key) && tradeOf(key) === trade;
  const inMarket = (key: string) => {
    if (isUSPreparation) {
      const course = resolveCourseKey(key);
      // Honour explicit links with the existing exam-fit warning, but do not
      // promote a Texas-specific course in another state's general picker.
      if (key === "us-texas-class-d-water" && pricingSearch.has("state") && !texas && pricingSelection.requestedProductKey !== key) return false;
      return course && usCatalogueProduct(course)?.key === key;
    }
    if (isAllProvincesCourse(key)) return true;
    if (selectedProvince === "NS") return isNovaScotiaCourseSupported(key);
    if (isWpi) return key.startsWith("wpi-");
    return !key.startsWith("wpi-") && !key.startsWith("us-");
  };
  const liveIndividualProducts = INDIVIDUAL(tr).filter(product => liveProductKeys.has(product.key));
  const relevantIndividualProducts = liveIndividualProducts.filter(product => offeredInContext(product.key));
  // Prioritize the finder’s exact matches without changing availability or
  // selecting a different product on a learner's behalf.
  if (pricingState) {
    const stream = new URLSearchParams(discovery).get("stream") ?? undefined;
    const matches = new Set(usCatalogueCourses(pricingState, stream).map(course => course.courseKey));
    relevantIndividualProducts.sort((a, b) => Number(matches.has(b.key)) - Number(matches.has(a.key)));
  }
  const visibleKeys = new Set(relevantIndividualProducts.map(product => product.key));
  const inventory = operatorInventory(commercialAvailability.isError ? undefined : commercialAvailability.data?.products.filter(product => visibleKeys.has(product.key)));
  // The inventory counts water and wastewater banks. Other trades are sold here too, so their questions count toward this page's total.
  const tradeCounts = new Map((commercialAvailability.isError ? [] : commercialAvailability.data?.products ?? [])
    .filter(product => visibleKeys.has(product.key) && (tradeForCourse(product.key) ?? "water") !== "water")
    .map(product => [product.key, product.questionCount]));
  const liveQuestionTotal = inventory.live ? [...tradeCounts.values()].reduce((sum, count) => sum + count, inventory.questions) : 0;
  const liveCourseLabel = commercialAvailability.isError
    ? tr("Course availability could not be verified", "La disponibilité des cours n’a pas pu être vérifiée")
    : commercialAvailability.isLoading || !commercialAvailability.data
      ? tr("Checking live course availability…", "Vérification en temps réel de la disponibilité des cours…")
      : liveQuestionTotal > 0
        ? tr(`${liveQuestionTotal.toLocaleString("en-CA")} verified questions across ${relevantIndividualProducts.length} currently available course${relevantIndividualProducts.length === 1 ? "" : "s"}`, `${liveQuestionTotal.toLocaleString("fr-CA")} questions validées dans ${relevantIndividualProducts.length} cours actuellement offert${relevantIndividualProducts.length === 1 ? "" : "s"}`)
        : relevantIndividualProducts.length
          ? tr("Question counts are temporarily unavailable", "Le nombre de questions est temporairement indisponible")
          : tr("No course is currently open for purchase", "Aucun cours n’est actuellement offert à l’achat");

  const { selectedProductKey } = availablePricingSelection(
    searchString, commercialAvailability.data ? liveProductKeys : undefined,
  );
  const selectedIndividualProduct = relevantIndividualProducts.find(product => product.key === selectedProductKey);
  const selectedIndividualKey = selectedIndividualProduct?.key ?? "";
  // Someone who already chose a course (an "unlock" button, an email, a course
  // page) should land on its price and buy button, not two screens above them.
  const arrivedWithCourse = useRef(Boolean(pricingSelection.requestedProductKey) && !window.location.hash);
  const passPickerRef = useRef<HTMLDivElement>(null);
  // A course chosen in the price list opens its price card and buy button.
  const choseFromPriceList = useRef(false);
  useEffect(() => {
    if (!selectedIndividualKey) return;
    if (choseFromPriceList.current) {
      choseFromPriceList.current = false;
      arrivedWithCourse.current = false;
      passPickerRef.current?.scrollIntoView({ block: "start" });
      return;
    }
    if (!arrivedWithCourse.current) return;
    arrivedWithCourse.current = false;
    if (window.scrollY < 40) passPickerRef.current?.scrollIntoView({ block: "start" });
  }, [selectedIndividualKey]);
  // A bookmarked or cancelled Canadian pass must never select its US counterpart.
  const canadianPassHref = isUSPreparation && !commercialAvailability.isLoading && !selectedIndividualProduct
    && selectedProductKey.startsWith("wpi-") && liveIndividualProducts.some(product => product.key === selectedProductKey && product.available)
    ? SITE_ORIGINS.CA + buildPricingHref(selectedProductKey, selectedProvince)
    : undefined;
  // 309A stays out of the operator totals, so its count comes straight from the live feed.
  const selectedQuestionCount = selectedIndividualProduct?.key === "electrician-309a"
    ? commercialAvailability.data?.products.find(product => product.key === "electrician-309a")?.questionCount
    : inventory.live && selectedIndividualProduct ? tradeCounts.get(selectedIndividualProduct.key) ?? inventory.countFor(selectedIndividualProduct.key) : undefined;
  const currentAnnualTiers = subProvince === "western" ? SUB_TIERS_WPI(tr) : SUB_TIERS_ONTARIO(tr);
  const selectedAnnualSubscription = currentAnnualTiers.find(tier => tier.tier === selectedAnnualTier);
  // Prices are public catalogue facts, so the list renders before the live
  // availability check returns. Once it has, the list shows exactly the
  // courses the picker offers. Checkout still depends on the live response.
  const listedProducts = commercialAvailability.data && !commercialAvailability.isError
    ? relevantIndividualProducts
    : INDIVIDUAL(tr).filter(product => product.available && offeredInContext(product.key));
  const priceRows = pricesByAmount(listedProducts, isUSPreparation);
  // Offer a trade once it has a pass on sale in this market. Until the live check returns, go by the catalogue.
  const onSale = (key: string) => !commercialAvailability.data || commercialAvailability.isError || liveProductKeys.has(key);
  // As with Texas Class D Water, a visitor who chose another state is not offered a Texas course. State course keys start with the state.
  const inChosenState = (key: string) => !usStudyContext.state || key.startsWith(`${usStudyContext.state.code.toLowerCase()}-`);
  const tradeChoices = (isUSPreparation ? US_TRADES : TRADES).flatMap((item): PricingTradeChoice[] => {
    if (item.id === "water") return [{ trade: item, href: isWater ? `/pricing?${searchString}` : buildPricingHref("", selectedProvince, searchString) }];
    const courseKey = isUSPreparation
      ? US_TRADE_RELEASE_KEYS.find(key => tradeOf(key) === item.id && onSale(key) && inChosenState(key))
      : INDIVIDUAL(tr).find(product => product.available && inMarket(product.key) && tradeOf(product.key) === item.id && onSale(product.key))?.key;
    const offer = courseKey && (isUSPreparation ? getReleasedUSProduct(courseKey) : SHARED_PRODUCTS.find(product => product.key === courseKey));
    return offer ? [{ trade: item, href: buildPricingHref(courseKey, selectedProvince, searchString), price: formatProductPrice(offer), opensCourse: isUSPreparation }] : [];
  });
  const openTrade = trade === "water" ? undefined : TRADES.find(item => item.id === trade);
  const tradePicker = <PricingTrades choices={tradeChoices} current={trade} onChoose={({ trade: chosen }) => {
    // Show the trade's prices from the top. Only a link to one course jumps down to its buy button.
    if (chosen.id !== trade) arrivedWithCourse.current = false;
  }} />;
  const choosePass = (key: string) => {
    if (key === selectedIndividualKey) {
      passPickerRef.current?.scrollIntoView({ block: "start" });
      return;
    }
    choseFromPriceList.current = true;
    navigate(buildPricingHref(key, selectedProvince, searchString));
    funnelAnalytics.mutate({ event: "course_browsed", courseKey: key, surface: "course_picker", visitorId: getAnonymousAnalyticsId(), ...pricingAttribution });
  };
  // Canadian visitors choose a province first. US visitors see prices first,
  // then the notes on how shared courses relate to state exams.
  const priceList = (
    <section className="pricing-price-list" aria-labelledby="pricing-price-list-heading">
      <h2 id="pricing-price-list-heading">{isUSPreparation ? tr("Prices for courses shared across states", "Tarifs des cours communs à plusieurs États") : openTrade ? tr(`${openTrade.name.en} exam pass`, `${openTrade.name.fr} : accès à l’examen`) : tr(`Prices for ${provinceInfo.name}`, `Tarifs pour ${provinceInfo.name}`)}</h2>
      {/* Checkout needs the live check. When it fails, say so here, where the learner is choosing. */}
      {commercialAvailability.isError && (
        <div role="alert" className="pricing-price-alert">
          <p>{tr("We could not check which courses are open for purchase. You can still read the prices. Try again to choose a course.", "Nous n’avons pas pu vérifier quels cours sont offerts à l’achat. Les tarifs restent affichés. Réessayez pour choisir un cours.")}</p>
          <button type="button" disabled={commercialAvailability.isFetching} onClick={() => void commercialAvailability.refetch()}>
            {commercialAvailability.isFetching ? tr("Checking…", "Vérification…") : tr("Try again", "Réessayer")}
          </button>
        </div>
      )}
      {priceRows.length > 0 ? (
        <ul>
          {priceRows.map(row => (
            <li key={row.price}>
              <span className="pricing-price-amount">{row.price}</span>
              <span className="pricing-price-courses">
                {row.courses.map(product => {
                  const grade = localGrade(product.key);
                  return <button type="button" key={product.key} disabled={commercialAvailability.isError} aria-pressed={product.key === selectedIndividualKey} onClick={() => choosePass(product.key)}>{grade && `${grade} · `}{product.shortName}</button>;
                })}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="pricing-price-note" role="status">{liveCourseLabel}</p>
      )}
      <p className="pricing-price-note">{tr("Choose a course to see what it includes and to buy. Every pass includes unlimited practice, the AI Tutor and step-by-step solutions. Plus applicable tax, calculated at checkout.", "Choisissez un cours pour voir ce qu’il comprend et l’acheter. Chaque accès comprend des exercices illimités, le Tuteur IA et des solutions étape par étape. Taxes applicables en sus, calculées au paiement.")}</p>
      {isUSPreparation && (
        <p className="pricing-price-note">
          <Link href={`/us/courses${usStudyContext.state ? `?state=${usStudyContext.state.code}` : ""}#course-prices`}>
            {tr("Looking for a course written for your state? See every US operator course and price →", "Vous cherchez un cours propre à votre État? Voir tous les cours d’opérateur et tarifs américains →")}
          </Link>
        </p>
      )}
    </section>
  );

  return (
    <div className="pricing-page public-redesign public-redesign-pricing">
      <style>{PRICING_STYLES}</style>

      {/* ── Nav ── */}
      <LandingNav isAuthenticated={!!isAuthenticated} currentPath="/pricing" />

      {/* ── Hero ── */}
      <div className="pricing-hero">
        <div className="pricing-hero-badge">{isUSPreparation ? tr("US operator certification preparation", "Préparation à la certification des opérateurs aux États-Unis") : isUS ? tr("US Water & Wastewater Operator Certification", "Certification des opérateurs en eau potable & en eaux usées aux États-Unis") : openTrade ? tr(`${openTrade.name.en} exam preparation across Canada`, `${openTrade.name.fr} : préparation à l’examen partout au Canada`) : tr("Canadian Water & Wastewater Operator Certification", "Certification des opérateurs en eau potable & en eaux usées au Canada")}</div>
        <h1>{isUSPreparation ? <>{tr("Choose Your US Exam", "Choisissez votre préparation")}<br />{tr("Preparation.", "aux examens américains.")}</> : <>{tr("Invest in Your Certification.", "Investissez dans votre certification.")}<br />{tr("One Exam Pass. 12 Months to Study.", "Un accès. 12 mois pour étudier.")}</>}</h1>
        {isUSPreparation ? (
          <p>{tr("Choose one course for 12 months of access from successful payment. Your pass includes unlimited practice, the AI Tutor and step-by-step solutions.", "Choisissez un cours pour 12 mois d’accès à compter de la confirmation du paiement. Votre accès comprend des exercices illimités, le Tuteur IA et des solutions étape par étape.")}</p>
        ) : (
          <p>{tr("One payment for one course. 12 months of access from successful payment. No subscription.", "Un paiement pour un cours. 12 mois d’accès à compter de la confirmation du paiement. Sans abonnement.")}</p>
        )}
        {tradePicker}
        {(isUSPreparation || !isWater) && priceList}
        {isUSPreparation ? (
          <div className="province-selector" style={{ marginTop: 24 }}>
            <div className="province-selector-label">{tr("US exam preparation", "Préparation aux examens américains")}</div>
            <div className="province-wpi-note" style={{ maxWidth: 640, lineHeight: 1.6, textAlign: "left" }}>
              <strong>{usStudyContext.state ? tr(`Your state: ${usStudyContext.state.name}`, `Votre État : ${usStudyContext.state.name}`) : tr("No state selected", "Aucun État sélectionné")}</strong>
              {invalidUSState && <div role="alert">{tr("State not recognized. No state exam match is confirmed.", "État non reconnu. Aucune correspondance avec un examen de cet État n’est confirmée.")}</div>}
              <div style={{ marginBlock: 8 }}><strong>{tr("All US exam passes, including shared WPI courses, are billed in US dollars (USD).", "Tous les cours de préparation aux examens américains, y compris les cours WPI communs, sont facturés en dollars américains (USD).")}</strong></div>
              <a href={`/us/courses${discovery}#course-prices`} style={{ display: "inline-block", marginBottom: 10, color: "#BAE6FD", textDecoration: "underline" }}>
                {usStudyContext.state ? tr(`Browse ${usStudyContext.state.name} courses and prices →`, `Cours et tarifs pour cet État (${usStudyContext.state.name}) →`) : tr("Browse state courses and prices →", "Voir les cours et les tarifs par État →")}
              </a>
              {texas && <div>{tr("Texas Class D Water is a separate state-specific course based on the public TCEQ topic scope.", "Texas Class D Water est un cours distinct propre à cet État, fondé sur les sujets d’examen publiés par la TCEQ.")}</div>}
              <div>{tr("US Class I and shared WPI courses prepare you for standardized exam content, not for any one state's local rules. Confirm your local exam, stream, class, edition, and eligibility with your certifying authority before purchase. Choosing a state does not confirm that a course fits your exam.", "Les cours américains de classe I et les cours communs de WPI couvrent le contenu des examens normalisés. Vérifiez votre examen, votre filière, votre classe, votre édition et votre admissibilité auprès de votre organisme de certification avant l’achat. La sélection d’un État ne confirme pas que la préparation convient à votre examen.")}</div>
            </div>
          </div>
        ) : isWater && (
        /* Canadian province selector. Operator certificates differ by province. */
        <div className="province-selector">
          <div className="province-selector-label">{tr("Select Your Province", "Sélectionnez votre province")}</div>
          <div className="province-pills">
            {PROVINCES(tr).map(p => (
              <button
                key={p.code}
                onClick={() => handleProvinceSelect(p.code)}
                className="province-pill"
                aria-pressed={selectedProvince === p.code}
                style={{
                  border: selectedProvince === p.code
                    ? "2px solid #7DD3FC"
                    : "1.5px solid rgba(255,255,255,0.15)",
                  background: selectedProvince === p.code
                    ? "rgba(125,211,252,0.15)"
                    : "rgba(255,255,255,0.07)",
                  color: selectedProvince === p.code ? "#7DD3FC" : "rgba(255,255,255,0.7)",
                  fontWeight: selectedProvince === p.code ? 700 : 500,
                }}
              >
                <span>{p.flag}</span>
                <span>{p.name}</span>
                {p.framework === "wpi" && (
                  <span className="province-wpi-tag">WPI</span>
                )}
              </button>
            ))}
          </div>
          {isWpi && (
            <div className="province-wpi-note">
              {selectedProvince === "NS" ? <>{NOVA_SCOTIA_PREPARATION_NOTE} <a href={NOVA_SCOTIA_EXAM_GUIDANCE_URL}>{tr("Official exam guidance", "Directives officielles sur les examens")}</a></> : <><strong>{provinceInfo.certBody}</strong> {tr("— WPI standardized exams apply to water and wastewater courses, and those question banks are aligned with WPI Need-to-Know Criteria.", "— Les examens normalisés de WPI s’appliquent aux cours d’eau potable et d’eaux usées, et leurs banques de questions sont conformes aux critères de connaissances essentielles de WPI.")}</>}
            </div>
          )}
        </div>
        )}
        {!isUSPreparation && isWater && priceList}

        <div style={{
          display: "inline-flex", alignItems: "center", gap: 8,
          background: "rgba(240,253,244,0.15)", border: "1.5px solid rgba(134,239,172,0.5)",
          borderRadius: 10, padding: "10px 18px", marginTop: 12, marginBottom: 4,
        }}>
          <span style={{ fontSize: 16 }}><Gift size={28} color="#1757B8" aria-hidden="true" /></span>
          <span style={{ fontSize: 14, fontWeight: 700, color: "#86EFAC" }}>{isUSPreparation || !isWater ? tr("Try 15 free practice questions before you choose a course.", "Essayez 15 questions de pratique gratuites avant de choisir un cours.") : tr("Every course includes 15 free practice questions and 10 AI Tutor messages. OIT also includes 50 flashcards and 30 mock questions.", "Chaque cours comprend 15 questions de pratique gratuites et 10 messages du Tuteur IA. Le cours OIT comprend aussi 50 cartes mémoire et 30 questions d’examen blanc.")}</span>
        </div>
        <div style={{ marginTop: 16, fontSize: 13 }}>
          {isUSPreparation ? (
            <a href={(siteForHostname(host)?.region === "US" ? SITE_ORIGINS.CA : "") + "/pricing?province=ON"} style={{ color: "#BAE6FD" }}>
              {tr("Looking for Canadian preparation?", "Vous cherchez une préparation aux examens canadiens?")}
            </a>
          ) : isWater && (
            <a href={(siteForHostname(host)?.region === "CA" ? SITE_ORIGINS.US : "") + "/us/courses"} referrerPolicy="no-referrer" style={{ color: "#BAE6FD" }}>
              {tr("Find a US course by state →", "Trouver un cours américain par État →")}
            </a>
          )}
          {isUSPreparation && <p><Link href={`/us/states${discovery}`} style={{ color: "#BAE6FD" }}>{tr("Check your state’s exam route", "Vérifiez le parcours d’examen de votre État")}</Link> · <Link href={teamsHref} style={{ color: "#BAE6FD" }}>{tr("Check team availability", "Vérifier les offres pour les équipes")}</Link></p>}
        </div>
      </div>

      {/* ── Content ── */}
      <div className="pricing-content">

        {/* ── Buyer-led pricing decision. Team plans cover operator courses only. ── */}
        {isWater && <section style={{ maxWidth: 860, margin: "0 auto 40px" }} aria-labelledby="pricing-path-heading">
          <div style={{ textAlign: "center", marginBottom: 18 }}>
            <h2 id="pricing-path-heading" style={{ margin: 0, color: "#0F172A", fontSize: 26, fontWeight: 900 }}>{tr("Who is buying access?", "Qui achète l’accès?")}</h2>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(260px, 100%), 1fr))", gap: 16 }}>
            <button
              type="button"
              onClick={() => {
                setBuyerType("individual");
                document.getElementById("individual-course-picker")?.focus();
                funnelAnalytics.mutate({ event: "buyer_path_selected", buyerType: "individual", visitorId: getAnonymousAnalyticsId(), ...pricingAttribution });
              }}
              style={{ textAlign: "left", cursor: "pointer", fontFamily: "inherit", padding: 22, borderRadius: 16, background: buyerType === "individual" ? "linear-gradient(135deg, #EFF6FF, #ECFEFF)" : "#fff", border: buyerType === "individual" ? "2px solid #2563EB" : "1.5px solid #E2E8F0", boxShadow: buyerType === "individual" ? "0 10px 24px rgba(37,99,235,0.12)" : "none" }}
            >
              <div style={{ fontSize: 25, marginBottom: 10 }}><User size={28} color="#1757B8" aria-hidden="true" /></div>
              <div style={{ fontSize: 18, fontWeight: 850, color: "#0F172A" }}>{tr("For myself", "Pour moi")}</div>
              <p style={{ margin: "6px 0 0", color: "#5B6B82", fontSize: 13, lineHeight: 1.5 }}>{tr("Choose one certification course with 12 months of individual access.", "Choisissez un cours de certification avec 12 mois d’accès individuel.")}</p>
              <div style={{ marginTop: 12, color: "#2563EB", fontSize: 13, fontWeight: 800 }}>{tr("Choose an Exam Pass →", "Choisissez un accès à un examen →")}</div>
            </button>
            <button
              type="button"
              onClick={() => {
                funnelAnalytics.mutate({ event: "buyer_path_selected", buyerType: "team", visitorId: getAnonymousAnalyticsId(), ...pricingAttribution });
                window.location.href = teamsHref;
              }}
              style={{ textAlign: "left", cursor: "pointer", fontFamily: "inherit", padding: 22, borderRadius: 16, background: buyerType === "team" ? "linear-gradient(135deg, #F0FDFA, #ECFEFF)" : "#fff", border: buyerType === "team" ? "2px solid #0D9488" : "1.5px solid #E2E8F0", boxShadow: buyerType === "team" ? "0 10px 24px rgba(13,148,136,0.12)" : "none" }}
            >
              <div style={{ fontSize: 25, marginBottom: 10 }}><Building2 size={28} color="#1757B8" aria-hidden="true" /></div>
              <div style={{ fontSize: 18, fontWeight: 850, color: "#0F172A" }}>{tr("For my team", "Pour mon équipe")}</div>
              <p style={{ margin: "6px 0 0", color: "#5B6B82", fontSize: 13, lineHeight: 1.5 }}>{isUSPreparation ? tr("Tell us your state, operator count and exam goals so we can confirm course fit.", "Indiquez votre État, le nombre d’opérateurs et les examens visés pour vérifier les cours qui conviennent.") : tr("Choose a six-month or annual subscription, or buy individual course passes with Teams Flex.", "Choisissez un abonnement de six ou douze mois ou achetez des accès par cours avec Équipes Flex.")}</p>
              <div className="pricing-team-plan-action" style={{ marginTop: 12, color: "#1757B8", fontSize: 13, fontWeight: 800 }}>{isUSPreparation ? tr("Discuss US team training →", "Discuter de la formation aux États-Unis →") : tr("Build a team plan →", "Créez un forfait d’équipe →")}</div>
            </button>
          </div>

          {buyerType === "individual" && activeSubs.length > 0 && (
            <div style={{ marginTop: 20, padding: "16px 18px", background: "#F0FDF4", border: "1px solid #86EFAC", borderRadius: 12, color: "#166534", fontSize: 13 }}>
              {tr("Your existing subscription remains active and grandfathered.", "Votre abonnement actuel reste actif et conserve ses conditions d’origine.")} <Link href="/account"><strong>{tr("Manage it in your account →", "Gérez-le dans votre compte →")}</strong></Link>
            </div>
          )}
        </section>}

        {isWater && buyerType === "team" && (
          <TeamSeatCalculator />
        )}

        {/* ── Fix 13: Annual vs One-Time Comparison Table ── */}
        <div style={{ display: buyerType === "individual" && individualModel === "allAccess" ? "block" : "none", maxWidth: 760, margin: "0 auto 48px", padding: "0 4px" }}>
          <p style={{ textAlign: "center", fontSize: 15, color: "#475569", marginBottom: 20, lineHeight: 1.6 }}>
            {tr("Choose annual all-access for multiple courses, or buy one course with a one-time payment.", "Choisissez un accès intégral annuel à plusieurs cours ou achetez un seul cours en un paiement unique.")}
          </p>
          <div style={{ overflowX: "auto", borderRadius: 12, border: "1px solid #E2E8F0", boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, background: "#fff" }}>
              <thead>
                <tr style={{ background: "#F8FAFC" }}>
                  <th style={{ padding: "12px 16px", textAlign: "left", fontWeight: 700, color: "#0F172A", borderBottom: "1px solid #E2E8F0", width: "28%" }}></th>
                  <th style={{ padding: "12px 16px", textAlign: "left", fontWeight: 700, color: "#7C3AED", borderBottom: "1px solid #E2E8F0" }}>{tr("Annual All-Access", "Accès intégral annuel")}</th>
                  <th style={{ padding: "12px 16px", textAlign: "left", fontWeight: 700, color: "#0047AB", borderBottom: "1px solid #E2E8F0" }}>{tr("One-Time Course Pass", "Accès à un cours avec paiement unique")}</th>
                </tr>
              </thead>
              <tbody>
                {[
                  [tr("Best for", "Idéal pour"), tr("Operators studying several streams or levels", "Opérateurs qui étudient plusieurs filières ou niveaux"), tr("One specific exam", "Un examen précis")],
                  ["Access", tr("Legacy plan terms", "Conditions des anciens forfaits"), tr("One course for 12 months", "Un cours pendant 12 mois")],
                  ["Billing", tr("Renews annually until cancelled", "Renouvellement annuel jusqu’à l’annulation"), tr("Single payment", "Paiement unique")],
                  ["Cancellation", tr("Stop renewal anytime; access continues through paid term", "Annulez le renouvellement en tout temps; votre accès reste valide jusqu’à la fin de la période payée"), tr("Not applicable", "Sans objet")],
                  ["Features", tr("Practice, mocks, flashcards, formulas, AI Tutor", "Pratique, examens blancs, cartes mémoire, formules, Tuteur IA"), tr("Same features for that course", "Mêmes fonctionnalités pour ce cours")],
                ].map(([label, annual, oneTime], i) => (
                  <tr key={label} style={{ background: i % 2 === 0 ? "#fff" : "#F8FAFC" }}>
                    <td style={{ padding: "11px 16px", fontWeight: 600, color: "#334155", borderBottom: "1px solid #F1F5F9" }}>{label}</td>
                    <td style={{ padding: "11px 16px", color: "#475569", borderBottom: "1px solid #F1F5F9" }}>{annual}</td>
                    <td style={{ padding: "11px 16px", color: "#475569", borderBottom: "1px solid #F1F5F9" }}>{oneTime}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        {/* ── Annual Subscription Section ── */}
        <div style={{ display: buyerType === "individual" && individualModel === "allAccess" ? "block" : "none", marginBottom: 56 }}>
          <div className="section-header">
            <div className="section-bar" style={{ background: "linear-gradient(180deg, #7C3AED, #4F46E5)" }} />
            <h2>{tr("Annual All-Access Subscriptions", "Abonnements annuels à accès intégral")}</h2>
            <span className="section-badge" style={{ background: "#F5F3FF", color: "#7C3AED", borderColor: "#C4B5FD" }}>{tr("New", "Nouveau")}</span>
          </div>
          <p style={{ fontSize: 13, color: "#5B6B82", margin: "0 0 20px", lineHeight: 1.5 }}>
            {isUS && !isUSPreparation
              ? tr("Subscribe annually and unlock every exam type for your class level. All four WPI tracks included: Water Treatment, Wastewater Treatment, Water Distribution, and Wastewater Collection. Prices in USD.", "Abonnez-vous pour un an et accédez à tous les types d’examens de votre classe. Les quatre filières WPI sont incluses : traitement de l’eau potable, traitement des eaux usées, distribution de l’eau potable et collecte des eaux usées. Prix en USD.")
              : tr("Legacy annual plans remain active under their original terms. New individual access is available as a 12-month Exam Pass for one selected certification course.", "Les anciens forfaits annuels restent actifs selon leurs conditions d’origine. Les nouveaux accès individuels sont offerts sous forme d’accès de 12 mois à un examen pour un seul cours de certification au choix.")}
          </p>

          {/* Province toggle for subscriptions */}
          {!isUSPreparation && (
          <div style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" }}>
            <button
              onClick={() => handleSubProvinceSelect("ontario")}
              style={{
                padding: "7px 18px", borderRadius: 20, fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
                background: subProvince === "ontario" ? "#EDE9FE" : "#F1F5F9",
                color: subProvince === "ontario" ? "#7C3AED" : "#64748B",
                border: subProvince === "ontario" ? "1.5px solid #C4B5FD" : "1.5px solid #E2E8F0",
              }}
            >
              🍁 Ontario (MOECP / OWWCO)
            </button>
            <button
              onClick={() => handleSubProvinceSelect("western")}
              style={{
                padding: "7px 18px", borderRadius: 20, fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
                background: subProvince === "western" ? "#ECFEFF" : "#F1F5F9",
                color: subProvince === "western" ? "#0E7490" : "#64748B",
                border: subProvince === "western" ? "1.5px solid #A5F3FC" : "1.5px solid #E2E8F0",
              }}
            >
              {tr("🏔️ Western Canada (WPI — BC, AB, SK, MB)", "🏔️ Ouest canadien (WPI — BC, AB, SK, MB)")}
            </button>
          </div>
          )}

          <div style={{ marginBottom: 24 }}>
            <label htmlFor="annual-tier-picker" style={{ display: "block", fontSize: 13, fontWeight: 800, color: "#334155", marginBottom: 8 }}>{tr("Choose the level of all-access you need", "Choisissez le niveau d’accès intégral dont vous avez besoin")}</label>
            <select
              id="annual-tier-picker"
              value={selectedAnnualTier}
              onChange={event => setSelectedAnnualTier(event.target.value as SubscriptionTier)}
              style={{ width: "100%", padding: "13px 14px", border: "1.5px solid #C4B5FD", borderRadius: 10, fontSize: 15, color: "#0F172A", background: "#fff", fontFamily: "inherit" }}
            >
              <option value="">{tr("Choose an annual option…", "Choisissez une option annuelle…")}</option>
              {currentAnnualTiers.map(tier => <option key={tier.tier} value={tier.tier}>{tier.label} All-Access — {tier.price}/year</option>)}
            </select>
          </div>

          {selectedAnnualSubscription ? (
            <div style={{ maxWidth: 520, margin: "0 auto 12px", background: selectedAnnualSubscription.highlight ? "linear-gradient(135deg, #F5F3FF, #EDE9FE)" : "#fff", border: selectedAnnualSubscription.highlight ? "2px solid #A78BFA" : "1.5px solid #E2E8F0", borderRadius: 16, padding: 24, textAlign: "left" }}>
              {selectedAnnualSubscription.badge && <div style={{ display: "inline-block", marginBottom: 10, padding: "4px 10px", borderRadius: 20, color: "#fff", background: "#7C3AED", fontSize: 10, fontWeight: 800, letterSpacing: "0.05em" }}>{selectedAnnualSubscription.badge}</div>}
              <div style={{ fontSize: 12, color: "#7C3AED", fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase" }}>{selectedAnnualSubscription.label} All-Access</div>
              <div style={{ marginTop: 5, fontSize: 30, color: "#0F172A", fontWeight: 900 }}>{selectedAnnualSubscription.price}<span style={{ color: "#5B6B82", fontSize: 14, fontWeight: 600 }}>{tr("/year", "/an")}</span></div>
              <p style={{ margin: "8px 0 14px", color: "#475569", fontSize: 14 }}>{selectedAnnualSubscription.tagline}</p>
              <ul style={{ margin: "0 0 18px", paddingLeft: 18, color: "#334155", fontSize: 13, lineHeight: 1.8 }}>
                <li>{tr("All included certification tracks for this level", "Tous les parcours de certification inclus pour ce niveau")}</li>
                <li>{tr("Mock exams, flashcards, formulas, and AI Tutor", "Examens blancs, cartes mémoire, formules et Tuteur IA")}</li>
                <li>Annual all-access subscription; renews yearly, cancel renewal anytime</li>
              </ul>
              <SubscriptionCheckoutButton tier={selectedAnnualSubscription.tier} province={subProvince} label={`Subscribe — ${selectedAnnualSubscription.price}/year`} priceLabel={`${selectedAnnualSubscription.price}/year`} currency={isUS ? "usd" : "cad"} />
            </div>
          ) : (
            <div style={{ padding: "24px", textAlign: "center", color: "#5B6B82", border: "1px dashed #CBD5E1", borderRadius: 12, background: "#F8FAFC" }}>{tr("Choose an annual option above to see one clear price and checkout option.", "Choisissez une option annuelle ci-dessus pour voir un prix clair et une option de paiement.")}</div>
          )}

          {(() => {
            const activeTiers = subProvince === "western" ? SUB_TIERS_WPI(tr) : SUB_TIERS_ONTARIO(tr);
            return (
              <div className="pricing-sub-grid" style={{ display: "none", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 16 }}>
                {activeTiers.map(tier => {
                  const isActivePlan = activePlanKeys.has(`${tier.tier}:${subProvince}`);
                  return (
                    <div
                      key={tier.tier}
                      style={{
                        background: isActivePlan
                          ? "linear-gradient(135deg, #F0FDF4, #DCFCE7)"
                          : tier.highlight ? "linear-gradient(135deg, #F5F3FF, #EDE9FE)" : "#fff",
                        border: isActivePlan
                          ? "2px solid #86EFAC"
                          : tier.highlight ? "2px solid #A78BFA" : "1.5px solid #E2E8F0",
                        borderRadius: 14,
                        padding: "20px 18px",
                        display: "flex",
                        flexDirection: "column",
                        gap: 12,
                        position: "relative",
                      }}
                    >
                      {isActivePlan ? (
                        <div style={{
                          position: "absolute", top: -10, left: "50%", transform: "translateX(-50%)",
                          background: "#16A34A", color: "#fff", fontSize: 10, fontWeight: 800,
                          padding: "3px 12px", borderRadius: 20, letterSpacing: "0.05em", whiteSpace: "nowrap",
                        }}>
                          {tr("✓ Your Current Plan", "✓ Votre forfait actuel")}
                        </div>
                      ) : tier.badge ? (
                        <div style={{
                          position: "absolute", top: -10, left: "50%", transform: "translateX(-50%)",
                          background: "#7C3AED", color: "#fff", fontSize: 10, fontWeight: 800,
                          padding: "3px 12px", borderRadius: 20, letterSpacing: "0.05em", whiteSpace: "nowrap",
                        }}>
                          {tier.badge}
                        </div>
                      ) : null}
                      <div>
                        <div style={{ fontSize: 11, fontWeight: 700, color: isActivePlan ? "#15803D" : "#7C3AED", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>
                          {tier.label} All-Access
                        </div>
                        <div style={{ fontSize: 26, fontWeight: 900, color: "#0F172A", lineHeight: 1 }}>
                          {tier.price}
                          <span style={{ fontSize: 13, fontWeight: 500, color: "#5B6B82" }}>{tr("/yr", "/an")}</span>
                        </div>
                        <div style={{ fontSize: 12, color: "#5B6B82", marginTop: 4 }}>{tier.tagline}</div>
                      </div>
                      <ul style={{ margin: 0, padding: "0 0 0 14px", fontSize: 12, color: "#475569", lineHeight: 1.8 }}>
                        <li style={{ color: "#334155" }}>Water Treatment &amp; Wastewater Treatment</li>
                        <li style={{ color: "#334155" }}>{subProvince === "ontario" ? tr("Water Distribution and Supply", "Distribution et approvisionnement en eau potable") : tr("Water Distribution", "Distribution de l’eau potable")} &amp; Wastewater Collection</li>
                        {tier.tier === "class4" && subProvince === "ontario" && <li style={{ color: "#334155" }}>{tr("Water Quality Analyst (WQA)", "Analyste de la qualité de l’eau (WQA)")}</li>}
                        {tier.tier === "all-access" && <li style={{ color: "#334155" }}>{tr("All classes — OIT through Class 4", "Toutes les classes — OIT à la classe 4")}</li>}
                        <li style={{ color: "#7C3AED", fontWeight: 600 }}>+ AI Tutor, Flashcards &amp; Mock Exams</li>
                      </ul>
                      {isActivePlan ? (
                        <Link href="/account" style={{ display: "block", padding: "11px 0", borderRadius: 10, background: "linear-gradient(135deg, #16A34A, #15803D)", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", width: "100%", marginTop: "auto", textDecoration: "none", textAlign: "center" }}>
                          {tr("Manage Subscription →", "Gérer votre abonnement →")}
                        </Link>
                      ) : (
                       <SubscriptionCheckoutButton
                          tier={tier.tier}
                          province={subProvince}
                          label={`Subscribe — ${tier.price}/yr`}
                          priceLabel={`${tier.price}/yr`}
                          currency={isUS ? "usd" : "cad"}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>

        {/* ── Individual Practice Passes — collapsible ── */}
        <div style={{ display: buyerType === "individual" || !isWater ? "block" : "none", marginTop: 24, marginBottom: 24 }}>
          <div style={{ padding: "18px 20px", background: "#EFF6FF", border: "1.5px solid #BFDBFE", borderRadius: 12 }}>
            <div style={{ fontSize: 17, fontWeight: 850, color: "#0F172A" }}>{tr("Choose your Individual Exam Pass", "Choisissez votre accès individuel à l’examen")}</div>
            <p style={{ margin: "5px 0 0", color: "#475569", fontSize: 13 }}>{tr("Select a currently available course that matches your upcoming exam. One-time payment; 12 months of access from successful payment.", "Choisissez un cours actuellement offert qui correspond à votre prochain examen. Paiement unique; 12 mois d'accès à partir du paiement.")}</p>
          </div>
          {showIndividual && (
            <div style={{ marginTop: 8, padding: "4px 0" }}>
              <div ref={passPickerRef} style={{ margin: "20px 0 24px", scrollMarginTop: 16 }}>
<label htmlFor="individual-course-picker" style={{ display: "block", fontSize: 13, fontWeight: 800, color: "#334155", marginBottom: 8 }}>{isUSPreparation ? tr("Select your stream and class", "Sélectionnez votre filière et votre classe") : !isWater ? tr("Select your course", "Sélectionnez votre cours") : tr("Select your jurisdiction, stream, and certification level", "Sélectionnez votre territoire de compétence, votre filière et votre niveau de certification")}</label>
                <select
                  id="individual-course-picker"
                  value={selectedIndividualKey}
                  onChange={e => {
                    if (!e.target.value && isUSPreparation) {
                      const next = new URLSearchParams({ country: "US" });
                      if (usStudyContext.state) next.set("state", usStudyContext.state.code);
                      navigate(`/pricing?${next}`);
                      return;
                    }
                    navigate(buildPricingHref(e.target.value, selectedProvince, searchString));
                    // Changing the picker is browsing, not buying. Only the buy
                    // button reports purchase intent, so the funnel measures
                    // people who actually tried to pay.
                    if (e.target.value) funnelAnalytics.mutate({ event: "course_browsed", courseKey: e.target.value, surface: "course_picker", visitorId: getAnonymousAnalyticsId(), ...pricingAttribution });
                  }}
                  style={{ width: "100%", padding: "13px 14px", border: "1.5px solid #BFDBFE", borderRadius: 10, fontSize: 15, color: "#0F172A", background: "#fff", fontFamily: "inherit" }}
                >
                  <option value="">{tr("Choose your Course Pass…", "Choisissez votre accès au cours…")}</option>
                  {relevantIndividualProducts.map(product => {
                    const grade = localGrade(product.key);
                    return <option key={product.key} value={product.key}>{grade && `${grade} · `}{product.shortName} — {priceLabel(product.key, isUSPreparation)}</option>;
                  })}
                </select>
                <p style={{ fontSize: 12, color: "#5B6B82", margin: "8px 0 0" }}>{liveCourseLabel}. {tr("Your selected pass includes practice questions, mock exams, flashcards, study resources, and the AI Tutor for that course.", "L'accès choisi comprend les questions de pratique, les examens blancs, les cartes mémoire, les ressources d'étude et le Tuteur IA pour ce cours.")}</p>
              </div>

              {selectedIndividualProduct ? (
                <div className="product-grid-1" style={{ marginBottom: 24 }}>
                  <ProductCard
                    key={selectedIndividualProduct.key}
                    product={selectedIndividualProduct}
                    usPricingSearch={isUSPreparation ? searchString : undefined}
                    verifiedQuestionCount={selectedQuestionCount}
                    isWpi={isWpi}
                    wpiLabel={isWpi ? WPI_WATER_LABELS(tr)[selectedIndividualProduct.key] : undefined}
                    isUS={isUS}
                  />
                </div>
              ) : canadianPassHref ? (
                <p>
                  {tr("For US preparation, choose a course above.", "Pour les examens américains, choisissez un cours ci-dessus.")}{" "}
                  <a href={canadianPassHref} style={{ color: "#1757B8", textDecoration: "underline" }}>{tr("View this WPI pass on our Canadian site", "Voir ce cours WPI sur notre site canadien")}</a>
                </p>
              ) : (
                <div style={{ padding: "24px", textAlign: "center", color: "#5B6B82", border: "1px dashed #CBD5E1", borderRadius: 12, background: "#F8FAFC" }}>
                  {commercialAvailability.isLoading ? tr("Checking the verified question banks available for purchase…", "Vérification des banques de questions validées offertes à l’achat…") : commercialAvailability.isError ? tr("We could not check course availability. Please reload to retry.", "Impossible de vérifier la disponibilité des cours. Veuillez recharger la page pour réessayer.") : pricingSelection.requestedProductKey ? tr("Your requested course is not currently open for purchase. Choose another course explicitly or join the course launch list.", "Le cours demandé n’est actuellement pas offert à l’achat. Sélectionnez vous-même un autre cours ou inscrivez-vous à la liste de lancement du cours.") : tr("Choose a course from the price list or the menu above to see what it includes and to buy.", "Choisissez un cours dans la liste de prix ou le menu ci-dessus pour voir ce qu’il comprend et l’acheter.")}
                </div>
              )}

              {!commercialAvailability.isLoading && (
                <div style={{ marginTop: 14, padding: "14px 16px", borderRadius: 12, background: "#F8FAFC", border: "1px solid #E2E8F0", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                  <p style={{ margin: 0, color: "#475569", fontSize: 12, lineHeight: 1.5 }}>{tr("Preparing for another certification? We will only open checkout when its verified question bank is ready.", "Vous préparez une autre certification? Nous n’activerons le paiement que lorsque la banque de questions vérifiée sera prête.")}</p>
                  <button type="button" onClick={() => setShowCourseLaunchNotify(true)} style={{ border: "1px solid #BFDBFE", background: "#EFF6FF", color: "#1D4ED8", borderRadius: 9, padding: "8px 12px", cursor: "pointer", fontFamily: "inherit", fontSize: 12, fontWeight: 800 }}>{tr("Join course launch list", "S’inscrire à la liste de lancement des cours")}</button>
                </div>
              )}

              {!isUSPreparation && (
              <div style={{ display: "none" }} aria-hidden="true">
        {/* Ontario header */}
        {!isWpi && (
          <div style={{ marginBottom: 32 }}>
            <div className="section-header">
              <div className="section-bar" style={{ background: "linear-gradient(180deg, #DC2626, #B91C1C)" }} />
              <h2>🍁 Ontario — MOECP / OWWCO</h2>
              <span className="section-badge" style={{ background: "#FEF2F2", color: "#B91C1C", borderColor: "#FECACA" }}>{tr("✓ Live", "✓ En ligne")}</span>
            </div>
            <p style={{ fontSize: 13, color: "#5B6B82", margin: 0, lineHeight: 1.5 }}>
              Ontario operator certification exams regulated by MOECP and administered by OWWCO. OIT through Class 4 Water &amp; Wastewater.
            </p>
          </div>
        )}

        {/* Water Treatment section */}
        <div style={{ marginBottom: 48 }}>
          <div className="section-header">
            <div className="section-bar" style={{ background: "linear-gradient(180deg, #1D4ED8, #0E7490)" }} />
            <h2>{tr("Water Treatment", "Traitement de l’eau potable")}</h2>
          </div>
          {!isWpi && (
            <div className="product-grid-5">
              {INDIVIDUAL(tr).filter(p => p.key === "oit" || (p.key.includes("-water") && !p.key.startsWith("wpi-") && !p.key.startsWith("us-"))).map(product => (
                <ProductCard key={product.key} product={product} isWpi={false} wpiLabel={undefined} />
              ))}
            </div>
          )}
          {isWpi && (
            <div className="product-grid-4">
              {INDIVIDUAL(tr).filter(p => p.key.startsWith("wpi-") && p.key.includes("-water") && !p.key.includes("-water-dist") && !p.key.includes("-water-coll")).map(product => (
                <ProductCard key={product.key} product={product} isWpi={true} wpiLabel={WPI_WATER_LABELS(tr)[product.key]} />
              ))}
            </div>
          )}
        </div>

        {/* Wastewater section */}
        <div style={{ marginBottom: 48 }}>
          <div className="section-header">
            <div className="section-bar" style={{ background: "linear-gradient(180deg, #0F766E, #065F46)" }} />
            <h2>{tr("Wastewater Treatment", "Traitement des eaux usées")}</h2>
          </div>
          {!isWpi && (
            <div className="product-grid-5">
              {INDIVIDUAL(tr).filter(p => p.key.includes("-ww") && !p.key.startsWith("wpi-")).map(product => (
                <ProductCard key={product.key} product={product} isWpi={false} wpiLabel={undefined} />
              ))}
            </div>
          )}
          {isWpi && (
            <div className="product-grid-4">
              {INDIVIDUAL(tr).filter(p => p.key.startsWith("wpi-") && p.key.includes("-wastewater")).map(product => (
                <ProductCard key={product.key} product={product} isWpi={true} wpiLabel={WPI_WATER_LABELS(tr)[product.key]} />
              ))}
            </div>
          )}
        </div>

        {/* Water Distribution section — WPI only */}
        {isWpi && (
          <div style={{ marginBottom: 48 }}>
            <div className="section-header">
              <div className="section-bar" style={{ background: "linear-gradient(180deg, #0369A1, #0284C7)" }} />
              <h2>{tr("🚰 Water Distribution", "🚰 Distribution d’eau potable")}</h2>
            </div>
            <div className="product-grid-4">
              {INDIVIDUAL(tr).filter(p => p.key.startsWith("wpi-") && p.key.includes("-water-dist")).map(product => (
                <ProductCard key={product.key} product={product} isWpi={true} wpiLabel={WPI_WATER_LABELS(tr)[product.key]} />
              ))}
            </div>
          </div>
        )}

        {/* Wastewater Collection section — WPI only */}
        {isWpi && (
          <div style={{ marginBottom: 48 }}>
            <div className="section-header">
              <div className="section-bar" style={{ background: "linear-gradient(180deg, #065F46, #047857)" }} />
              <h2>{tr("🔩 Wastewater Collection", "🔩 Collecte des eaux usées")}</h2>
            </div>
            <div className="product-grid-4">
              {INDIVIDUAL(tr).filter(p => p.key.startsWith("wpi-") && p.key.includes("-water-coll")).map(product => (
                <ProductCard key={product.key} product={product} isWpi={true} wpiLabel={WPI_WATER_LABELS(tr)[product.key]} />
              ))}
            </div>
          </div>
        )}

        {/* WQA section */}
        <div style={{ marginBottom: 48 }}>
          <div className="section-header">
            <div className="section-bar" style={{ background: "linear-gradient(180deg, #B45309, #92400E)" }} />
            <h2>{tr("Water Quality Analyst", "Analyste de la qualité de l’eau")}</h2>
          </div>
          <div className="product-grid-1">
            {INDIVIDUAL(tr).filter(p => p.key === "wqa").map(product => (
              <ProductCard key={product.key} product={product} isUS={isUS} />
            ))}
          </div>
        </div>

        {/* WPI cross-sell section — shown on Ontario tab only */}
        {!isWpi && (
          <div style={{ marginBottom: 48 }}>
            <div className="section-header">
              <div className="section-bar" style={{ background: "linear-gradient(180deg, #0E7490, #0891B2)" }} />
              <h2>🌊 WPI — BC / AB / SK / MB</h2>
              <span className="section-badge" style={{ background: "#ECFEFF", color: "#0E7490", borderColor: "#A5F3FC" }}>{tr("✓ Live", "✓ En ligne")}</span>
            </div>
            <p style={{ fontSize: 13, color: "#5B6B82", margin: "0 0 20px", lineHeight: 1.5 }}>
              {tr("Independent preparation aligned with published WPI Need-to-Know Criteria. Confirm your authority's current requirements.", "Préparation indépendante conforme aux critères de connaissances essentielles publiés par WPI. Vérifiez les exigences en vigueur auprès de votre organisme de réglementation.")}
            </p>
            {/* WPI Water row */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "0 0 10px", flexWrap: "wrap" }}>
                <p style={{ fontSize: 12, fontWeight: 700, color: "#0E7490", textTransform: "uppercase", letterSpacing: "0.05em", margin: 0 }}>{tr("Water Treatment", "Traitement de l’eau potable")}</p>
              </div>
              <div className="product-grid-4">
                {INDIVIDUAL(tr).filter(p => p.key.startsWith("wpi-") && p.key.includes("-water")).map(product => (
                  <ProductCard key={product.key} product={product} isUS={isUS} />
                ))}
              </div>
            </div>
            {/* WPI Wastewater row */}
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "0 0 10px", flexWrap: "wrap" }}>
                <p style={{ fontSize: 12, fontWeight: 700, color: "#0F766E", textTransform: "uppercase", letterSpacing: "0.05em", margin: 0 }}>{tr("Wastewater Treatment", "Traitement des eaux usées")}</p>
              </div>
              <div className="product-grid-4">
                {INDIVIDUAL(tr).filter(p => p.key.startsWith("wpi-") && p.key.includes("-wastewater")).map(product => (
                  <ProductCard key={product.key} product={product} isUS={isUS} />
                ))}
              </div>
            </div>
          </div>
        )}

              </div>
              )}

            </div>
          )}
        </div>

        {/* Trust section */}
        <div
          style={{
            display: buyerType === "individual" ? "block" : "none",
            marginTop: 64,
            padding: "32px 20px",
            background: "#fff",
            borderRadius: 16,
            border: "1px solid #E2E8F0",
            textAlign: "center",
          }}
        >
          <h3 style={{ fontSize: 18, fontWeight: 800, color: "#0F172A", margin: "0 0 8px" }}>
            {tr("Everything you need to pass — included with your Exam Pass", "Tout pour réussir — inclus dans votre accès à l’examen")}
          </h3>
          <p style={{ color: "#5B6B82", fontSize: 14, margin: "0 0 8px" }}>
            {tr("Individual Exam Passes are one-time purchases with no renewal. Grandfathered annual subscriptions continue through their paid term if renewal is cancelled.", "Les accès individuels à l’examen sont des achats uniques sans renouvellement. Les abonnements annuels bénéficiant de droits acquis restent actifs jusqu’à la fin de la période payée si le renouvellement est annulé.")}
          </p>
          <p className="pricing-trust-caption" style={{ color: "#5B6B82", fontSize: 12, margin: "0 0 24px" }}>
            {liveCourseLabel}. {isUSPreparation ? tr("US exam preparation with AI explanations; confirm your local exam requirements.", "Préparation aux examens américains avec des explications de l’IA; vérifiez les exigences d’examen de votre région.") : tr("Canada-specific and AI-explained.", "Adapté au Canada et expliqué par l’IA.")}
          </p>
          <div className="trust-grid">
            {[
              { icon: <LibraryBig size={28} color="#1757B8" aria-hidden="true" />, label: selectedQuestionCount ? tr(`${selectedQuestionCount.toLocaleString("en-CA")} practice questions`, `${selectedQuestionCount.toLocaleString("fr-CA")} questions de pratique`) : tr("Course-specific question bank", "Banque de questions du cours") },
              { icon: <TutorGuideMark size={24} color="#087F78" />, label: tr("AI Tutor Chat", "Clavardage avec le Tuteur IA") },
              { icon: <PencilLine size={28} color="#1757B8" aria-hidden="true" />, label: tr("Mock Practice", "Pratique avec des examens blancs") },
              { icon: "🃏", label: tr("Course Flashcards", "Cartes mémoire du cours") },
              { icon: <BookOpen size={28} color="#1757B8" aria-hidden="true" />, label: tr("Study Resources", "Ressources d’étude") },
              { icon: <Lightbulb size={28} color="#1757B8" aria-hidden="true" />, label: tr("AI Step-by-Step Explanations", "Explications étape par étape de l’IA") },
              { icon: <BarChart3 size={28} color="#1757B8" aria-hidden="true" />, label: tr("Score History", "Historique des résultats") },
              { icon: <Target size={28} color="#1757B8" aria-hidden="true" />, label: tr("Adaptive Difficulty", "Difficulté adaptative") },
              { icon: <Repeat size={28} color="#1757B8" aria-hidden="true" />, label: tr("Unlimited Attempts", "Tentatives illimitées") },
              { icon: <Ruler size={28} color="#1757B8" aria-hidden="true" />, label: tr("Formula Sheets", "Fiches de formules") },
              { icon: <Smartphone size={28} color="#1757B8" aria-hidden="true" />, label: tr("Mobile Friendly", "Adapté aux appareils mobiles") },
            ].map(f => (
              <div
                key={f.label}
                style={{
                  padding: "16px 12px",
                  background: "#F8FAFC",
                  borderRadius: 10,
                  border: "1px solid #E2E8F0",
                }}
              >
                <div style={{ fontSize: 24, marginBottom: 6 }}>{f.icon}</div>
                <div style={{ fontSize: 13, fontWeight: 600, color: "#334155" }}>{f.label}</div>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* Teams / Utilities CTA */}
      <div
        style={{
          display: buyerType === "individual" ? "flex" : "none",
          marginTop: 48,
          background: "linear-gradient(135deg, #0F172A 0%, #1E3A5F 100%)",
          borderRadius: 20,
          padding: "40px 28px",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          gap: 16,
          border: "1px solid rgba(99,179,237,0.2)",
        }}
      >
        <div style={{ fontSize: 36 }}><Building2 size={28} color="#1757B8" aria-hidden="true" /></div>
        <h3 style={{ fontSize: 22, fontWeight: 900, color: "#fff", margin: 0, lineHeight: 1.2 }}>
          {tr("Planning team access?", "Vous prévoyez un accès pour votre équipe?")}
        </h3>
        <p style={{ color: "#5B6B82", fontSize: 14, margin: 0, maxWidth: 480, lineHeight: 1.6 }}>
          {isUSPreparation ? tr("Check US team training options by state and certification stream. Managers can assign courses and review operator progress.", "Consultez les options de formation par État et par volet de certification. Les gestionnaires peuvent attribuer des cours et suivre les progrès des opérateurs.") : tr("Individual Exam Passes provide 12 months of course-specific access. Teams Flex, Teams 6-Month and Teams Annual options are available for organizations that need named operator licences.", "Les accès individuels à l’examen donnent accès à un cours précis pendant 12 mois. Les options Teams Flex, Équipes 6 mois et Teams Annual sont offertes aux organisations qui ont besoin de licences nominatives pour leurs opérateurs.")}
        </p>
        <a
          href={teamsHref}
          className="pricing-team-cta"
          style={{
            marginTop: 8,
            display: "inline-block",
            background: "#3B82F6",
            color: "#fff",
            fontWeight: 700,
            fontSize: 15,
            padding: "12px 28px",
            borderRadius: 10,
            textDecoration: "none",
            letterSpacing: 0.2,
          }}
        >
          {isUSPreparation ? tr("Ask about US team training →", "Se renseigner sur la formation aux États-Unis →") : tr("View team launch details →", "Voir les détails du lancement pour les équipes →")}
        </a>
      </div>

      {/* FAQ Section */}
      <div style={{ marginTop: 64, maxWidth: 720, margin: "64px auto 0" }}>
        <h3 style={{ fontSize: 22, fontWeight: 900, color: "#0F172A", textAlign: "center", marginBottom: 8 }}>{tr("Frequently Asked Questions", "Foire aux questions")}</h3>
        <p style={{ color: "#5B6B82", fontSize: 14, textAlign: "center", marginBottom: 32 }}>{tr("Everything you need to know before purchasing.", "Tout ce que vous devez savoir avant d’acheter.")}</p>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {[
            {
              q: tr("What does an Individual Exam Pass include?", "Que comprend un accès individuel à un examen?"),
              a: tr("An Individual Exam Pass gives one learner 12 months of access to one selected certification course from successful payment. It includes practice questions, AI Tutor, mock exams, flashcards, formulas, and study resources for that course.", "Un accès individuel à un examen donne à un apprenant accès à un seul cours de certification au choix pendant 12 mois à compter de la confirmation du paiement. Il comprend les questions de pratique, le Tuteur IA, les examens blancs, les cartes mémoire, les formules et les ressources d’étude de ce cours.")
            },
            {
              q: tr("What if I need access for several operators or courses?", "Que faire si j’ai besoin d’un accès pour plusieurs opérateurs ou plusieurs cours?"),
              a: isUSPreparation ? tr("Each pass covers one course for one learner. Contact Echelon about training for multiple US operators.", "Chaque accès couvre un cours pour un apprenant. Communiquez avec Echelon pour la formation de plusieurs opérateurs aux États-Unis.") : tr("Individual Exam Passes cover one course for one learner. Teams Flex supports course-specific licences for named operators. Teams 6-Month covers all four streams. Teams Annual supports year-round organizational access.", "Chaque accès individuel à un examen couvre un cours pour un apprenant. Teams Flex offre des licences par cours pour des opérateurs désignés. Équipes 6 mois couvre les quatre volets. Teams Annual offre un accès à l’année pour les organisations.")
            },
            {
              q: tr("How do I access my passes after purchase?", "Comment retrouver mes accès après l’achat?"),
              a: isUSPreparation ? tr("Open My Account on this site and enter the email used for your purchase. Use the six-digit code sent to that address to restore access.", "Ouvrez Mon compte sur ce site et entrez l’adresse courriel utilisée lors de l’achat. Utilisez le code à six chiffres envoyé à cette adresse pour rétablir votre accès.") : tr("After checkout, you'll receive a Stripe receipt to your email. Visit echeloninstitute.ca/account and enter your purchase email to restore access on any device. Enter the six-digit verification code sent to your purchase email to sign in on that device.", "Après le paiement, vous recevrez un reçu de Stripe par courriel. Visitez echeloninstitute.ca/account et entrez l’adresse courriel utilisée lors de l’achat pour rétablir votre accès sur n’importe quel appareil. Entrez le code de vérification à six chiffres envoyé à cette adresse courriel pour vous connecter sur cet appareil.")
            },
            {
              q: tr("Can I use Echelon on my phone or tablet?", "Puis-je utiliser Echelon sur mon téléphone ou ma tablette?"),
              a: tr("Yes. Echelon is fully mobile-friendly and works on any modern browser — iOS Safari, Android Chrome, or desktop. No app download required.", "Oui. Echelon est entièrement adapté aux appareils mobiles et fonctionne sur tous les navigateurs modernes — Safari sur iOS, Chrome sur Android ou tout navigateur sur ordinateur. Aucune application à télécharger.")
            },
            {
              q: tr("What is your refund policy?", "Quelle est votre politique de remboursement?"),
              a: `${INDIVIDUAL_REFUND_SUMMARY} ${TEAM_REFUND_SUMMARY} Contact ${REFUND_CONTACT_EMAIL} with your purchase email and Stripe receipt.`
            },
            {
              q: tr("How do Teams / utility plans work?", "Comment fonctionnent les forfaits Teams / services publics?"),
              a: isUSPreparation ? tr("Visit the US Teams page to review training options by state, stream and team size. Contact Echelon for help matching your operators’ grades.", "Consultez la page des équipes américaines pour comparer les options selon l’État, le volet et la taille de l’équipe. Échelon peut vous aider à choisir les cours adaptés aux niveaux de vos opérateurs.") : tr("Teams Flex gives each named operator 6 months of access to one course. Teams 6-Month covers all four streams and renews every six months. Teams Annual supports year-round organizational access by stream. Visit the Teams page to build a plan.", "Teams Flex donne à chaque opérateur désigné 6 mois d’accès à un cours. Équipes 6 mois couvre les quatre volets et se renouvelle tous les six mois. Teams Annual offre aux organisations un accès à l’année par volet. Visitez la page Teams pour créer un forfait.")
            },
            {
              q: isUSPreparation ? tr("Is Echelon affiliated with WPI or my state certifying authority?", "Echelon est-il affilié à WPI ou à l’organisme de certification de mon État?") : tr("Is Echelon affiliated with MOECP, OWWCO, EOCP, or WPI?", "Echelon est-il affilié à MOECP, à OWWCO, à EOCP ou à WPI?"),
              a: isUSPreparation
                ? tr("Echelon Institute is independent. WPI and state authorities do not endorse our courses. Confirm your exam, class and local requirements with your certifying authority before buying.", "Echelon Institute est indépendant. Ni WPI ni les autorités des États n’approuvent nos cours. Avant d’acheter, confirmez votre examen, votre classe et les exigences locales auprès de votre organisme de certification.")
                : tr("No. Echelon Institute is an independent exam prep platform. We are not affiliated with, endorsed by, or the official certifying body for any provincial or national certification program. We help operators prepare — the official exams are administered by your provincial authority.", "Non. Echelon Institute est une plateforme indépendante de préparation aux examens. Nous ne sommes affiliés à aucun programme de certification provincial ou national, ne sommes approuvés par aucun de ces programmes et ne sommes l’organisme de certification officiel d’aucun d’entre eux. Nous aidons les opérateurs à se préparer — les examens officiels sont administrés par votre autorité provinciale.")
            },
            {
              q: tr("Can I cancel or get a refund?", "Puis-je annuler ou obtenir un remboursement?"),
              a: `Individual Exam Passes are one-time purchases with 12 months of access from successful payment and no renewal to cancel. If you have a legacy annual subscription, you can cancel renewal from your account page. ${INDIVIDUAL_REFUND_SUMMARY} Contact ${REFUND_CONTACT_EMAIL}.`
            },
          ].map((item, i) => (
            <FAQItem key={i} q={item.q} a={item.a} />
          ))}
        </div>
        <div style={{ textAlign: "center", marginTop: 32, padding: "20px", background: "#F8FAFC", borderRadius: 12, border: "1px solid #E2E8F0" }}>
          <p style={{ color: "#5B6B82", fontSize: 13, margin: "0 0 8px" }}>{tr("Still have questions?", "Vous avez encore des questions?")}</p>
          <a className="pricing-support-link" href="mailto:abello@echeloninstitute.ca?subject=Pricing%20Question" style={{ color: "#3B82F6", fontWeight: 700, fontSize: 13 }}>Email abello@echeloninstitute.ca →</a>
        </div>
      </div>

      {/* Footer */}
      <SiteFooter note={<>{tr("Payments secured by Stripe. ·", "Paiements sécurisés par Stripe. ·")} <a href="/account">{tr("My Account", "Mon compte")}</a> · <a href="mailto:abello@echeloninstitute.ca">{tr("Support", "Soutien")}</a></>} />
      {showCourseLaunchNotify && (
        <NotifyModal
          courseCode="ECHELON-COURSE-RELAUNCH"
          courseTitle="the next Echelon course launch"
          onClose={() => setShowCourseLaunchNotify(false)}
        />
      )}
    </div>
  );
}

// ─── Product Card ────────────────────────────────────────────────────────
function ProductCard({
  product,
  isWpi = false,
  wpiLabel,
  isUS = false,
  verifiedQuestionCount,
  usPricingSearch,
}: {
  product: Product;
  isWpi?: boolean;
  wpiLabel?: { shortName: string; description: string; badge?: string };
  isUS?: boolean;
  verifiedQuestionCount?: number;
  usPricingSearch?: string;
}) {
  const tr = useT();
  const currentSearch = useSearch();
  const searchString = usPricingSearch ?? currentSearch;
  const { jurisdiction } = readIndividualCheckoutContext(searchString, resolveCourseKey(product.key)?.examFamily);
  const isUSPreparation = Boolean(usPricingSearch) && product.key.startsWith("wpi-");
  const pricingState = usPricingSearch ? getStateByCode(readUSStudyContext(usPricingSearch).state?.code) : undefined;
  const grade = usLocalExamLabel(pricingState, resolveCourseKey(product.key));
  const { us, otherSite } = checkoutMarket(product.key, searchString, Boolean(usPricingSearch));
  const referral = useReferralCheckout(product.available && !otherSite ? product.key : undefined, undefined, us);
  const price = referral.price ?? priceLabel(product.key, us);
  if (!price) return null;
  const quizPath = PRODUCT_STUDY_PATHS[product.key]?.quizPath;
  const quizHref = quizPath && courseProvinceHref(quizPath, product.key, new URLSearchParams(searchString).get("province"), searchString);
  const displayName = isWpi && wpiLabel ? wpiLabel.shortName : product.shortName;
  const displayDesc = isUSPreparation
    ? SHARED_PRODUCTS.find(item => item.key === product.key)!.description
    : isWpi && wpiLabel ? wpiLabel.description : product.description;
  const displayBadge = isWpi && wpiLabel?.badge ? wpiLabel.badge : product.badge;
  const displayBadgeColor = isWpi && wpiLabel?.badge ? "#0E7490" : product.badgeColor === "#16A34A" ? "#166534" : (product.badgeColor ?? "#1D4ED8");

  const questionCount = verifiedQuestionCount?.toLocaleString(tr("en-CA", "fr-CA"));
  const displayFeatures = (product.features ?? []).map(feature =>
    isUSPreparation && feature === "BC / AB / SK / MB" ? tr("WPI standardized content", "Contenu normalisé de WPI") : feature,
  );
  if (questionCount) {
    displayFeatures.unshift(tr(`${questionCount} verified practice questions`, `${questionCount} questions de pratique validées`));
  }

  return (
    <div
      style={{
        background: "#fff",
        borderRadius: 16,
        border: `1.5px solid ${product.border}`,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        transition: "box-shadow 0.2s, transform 0.2s",
        boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
      }}
      onMouseEnter={e => {
        (e.currentTarget as HTMLDivElement).style.boxShadow = "0 8px 32px rgba(0,0,0,0.10)";
        (e.currentTarget as HTMLDivElement).style.transform = "translateY(-3px)";
      }}
      onMouseLeave={e => {
        (e.currentTarget as HTMLDivElement).style.boxShadow = "0 1px 4px rgba(0,0,0,0.06)";
        (e.currentTarget as HTMLDivElement).style.transform = "translateY(0)";
      }}
    >
      {/* Coloured top accent bar */}
      <div style={{ height: 4, background: product.color, flexShrink: 0 }} />

      {/* Card body */}
      <div style={{ padding: "14px 16px 0", flex: 1, display: "flex", flexDirection: "column" }}>

        {/* Header row: label tag + question count + badge */}
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginBottom: 10 }}>
          <span style={{
            background: product.bg, color: product.color,
            fontSize: 12, fontWeight: 700, padding: "3px 9px", borderRadius: 6,
            letterSpacing: "0.06em", textTransform: "uppercase", flexShrink: 0,
          }}>
            {tr("Practice Pass", "Accès à la pratique")}
          </span>
          <span style={{ flex: 1 }} />
          {questionCount && (
            <span style={{
              fontSize: 12, fontWeight: 600, color: product.color,
              background: product.bg, borderRadius: 6, padding: "2px 8px", flexShrink: 0,
            }}>
              {questionCount} Q
            </span>
          )}
          {displayBadge && (
            <span style={{
              background: displayBadgeColor, color: "#fff",
              fontSize: 12, fontWeight: 700, padding: "3px 8px", borderRadius: 20,
              letterSpacing: "0.05em", textTransform: "uppercase", flexShrink: 0,
            }}>
              {displayBadge}
            </span>
          )}
        </div>

        {/* Title + description */}
        {grade && pricingState && <p style={{ fontSize: 14, color: "#10584e", fontWeight: 700, marginBottom: 6 }}>{pricingState.name} · {grade}</p>}
        <h3 style={{ fontSize: 15, fontWeight: 800, color: "#0F172A", margin: "0 0 6px", fontFamily: "Sora, sans-serif", lineHeight: 1.3 }}>
          {displayName}
        </h3>
        <p style={{ fontSize: 12, color: "#475569", lineHeight: 1.5, margin: "0 0 10px" }}>
          {displayDesc}
        </p>

        {/* Feature pills */}
        {displayFeatures.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 10 }}>
            {displayFeatures.map(f => (
              <span key={f} style={{
                fontSize: 12, color: product.color, background: product.bg,
                borderRadius: 20, padding: "2px 8px", fontWeight: 500,
              }}>{f}</span>
            ))}
          </div>
        )}

        {/* Spacer pushes price + CTA to bottom */}
        <div style={{ flex: 1 }} />

        {/* Price row */}
        <div style={{
          borderTop: "1px solid #F1F5F9", paddingTop: 10, marginBottom: 10,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <span style={{ fontSize: 24, fontWeight: 900, color: "#0F172A", lineHeight: 1 }}>
              {price}
            </span>
            {product.available && (
              <span style={{
                marginLeft: "auto", fontSize: 12, fontWeight: 600, color: "#15803D",
                background: "#F0FDF4", border: "1px solid #86EFAC",
                borderRadius: 6, padding: "3px 8px", whiteSpace: "nowrap",
              }}>{tr("15 free ✓", "15 gratuites ✓")}</span>
            )}
          </div>
          <span style={{
            display: "inline-block",
            fontSize: 12, color: "#5B6B82", fontWeight: 500,
            background: "#F8FAFC", border: "1px solid #E2E8F0",
            borderRadius: 20, padding: "2px 10px",
          whiteSpace: "nowrap",
          }}>{tr("One-time payment · 12 months access", "Paiement unique · 12 mois d’accès")}</span>
          <p style={{ margin: "6px 0 0", fontSize: 12, color: "#5B6B82" }}>
            {tr("Plus applicable tax, calculated at checkout.", "Taxes applicables en sus, calculées au paiement.")}
          </p>
        </div>
      </div>

      {/* CTA footer */}
      <div style={{ padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: 6 }}>
        {usPricingSearch && <USCourseFit courseKey={product.key} stateCode={pricingState?.code} />}
        {otherSite && product.available ? (
          <a href={otherSite} className="block rounded-xl bg-blue-700 px-4 py-3 text-center font-bold text-white">
            {us ? tr("Continue on the US site", "Continuer sur le site américain") : tr("Continue on the Canadian site", "Continuer sur le site canadien")} →
          </a>
        ) : <CheckoutButton
          productKey={product.key}
          label={usPricingSearch ? tr(`Buy course pass · ${price}`, `Acheter le cours · ${price}`) : tr(`Get ${product.shortName} Pass →`, `Obtenir l’accès · ${product.shortName} →`)}
          usCourseHref={usPricingSearch ? quizHref : undefined}
          usPricingSearch={usPricingSearch}
          disabled={!product.available}
          province={usPricingSearch || isUS ? "unknown" : jurisdiction === "NS" ? "nova-scotia" : jurisdiction === "ON" ? "ontario" : jurisdiction ? "western" : undefined}
          jurisdiction={jurisdiction}
        />}
        {product.available && quizHref && (
          <Link href={quizHref} style={{ display: "block", width: "100%", padding: "9px", background: "transparent", color: "#5B6B82", border: "1px solid #E2E8F0", borderRadius: 10, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", textDecoration: "none", textAlign: "center", boxSizing: "border-box" }}>
            {tr("Try Free →", "Essayer gratuitement →")}
          </Link>
        )}
        {FLASHCARD_ROUTES[product.key] && (
          <Link href={courseProvinceHref(FLASHCARD_ROUTES[product.key], product.key, new URLSearchParams(searchString).get("province"), searchString)}>
            <span style={{
              display: "block", textAlign: "center", fontSize: 13, fontWeight: 600,
              color: "#10458F", textDecoration: "underline", textUnderlineOffset: 3, padding: "6px 0",
              cursor: "pointer",
            }}>
              {tr("🃏 Preview Flashcards", "🃏 Aperçu des cartes mémoire")}
            </span>
          </Link>
        )}
      </div>
    </div>
  );
}

// ─── FAQ Item ────────────────────────────────────────────────────────────
function FAQItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div
      style={{
        background: "#fff",
        border: "1px solid #E2E8F0",
        borderRadius: 12,
        overflow: "hidden",
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(o => !o)}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "16px 20px",
          background: "none",
          border: "none",
          cursor: "pointer",
          fontFamily: "inherit",
          textAlign: "left",
          gap: 12,
        }}
      >
        <span style={{ fontSize: 14, fontWeight: 700, color: "#0F172A", lineHeight: 1.4 }}>{q}</span>
        <span className="pricing-faq-indicator" style={{ fontSize: 18, color: "#5B6B82", flexShrink: 0, transform: open ? "rotate(45deg)" : "none", transition: "transform 0.2s" }}>+</span>
      </button>
      {open && (
        <div style={{ padding: "0 20px 16px", fontSize: 13, color: "#5B6B82", lineHeight: 1.7, borderTop: "1px solid #F1F5F9" }}>
          <div style={{ paddingTop: 12 }}>{a}</div>
        </div>
      )}
    </div>
  );
}
