import { useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { calculateBlendedDiscount } from "@shared/pricingCatalogue";
import {
  type CanadianTeamRegion,
  TEAM_REGION_LABELS,
  CANADIAN_TEAM_REGION_VALUES,
  isCanadianTeamRegion,
  teamRegionExamFamily,
} from "@shared/teamPricing";
import { isNovaScotiaCourseSupported } from "@shared/novaScotiaPreparation";
import { useT, tr, currentSiteLanguage } from "@/lib/siteLanguage";
import { frLabel } from "@/lib/frenchLabels";

interface FlexItem {
  courseKey: string;
  termMonths: 3 | 6;
  quantity: number;
}

interface CourseOption {
  key: string;
  label: string;
  band: "oit" | "class1" | "class2" | "class3" | "class4" | "wqa";
}

const ONTARIO_COURSES: CourseOption[] = [
  { key: "oit", label: "OIT Water", band: "oit" },
  { key: "oit-ww", label: "OIT Wastewater", band: "oit" },
  { key: "class1-water", label: "Class 1 Water Treatment", band: "class1" },
  { key: "class1-ww", label: "Class 1 Wastewater Treatment", band: "class1" },
  { key: "class1-water-dist", label: "Class 1 Water Distribution and Supply", band: "class1" },
  { key: "class1-wastewater-coll", label: "Class 1 Wastewater Collection", band: "class1" },
  { key: "class2-water", label: "Class 2 Water Treatment", band: "class2" },
  { key: "class2-ww", label: "Class 2 Wastewater Treatment", band: "class2" },
  { key: "class2-water-dist", label: "Class 2 Water Distribution and Supply", band: "class2" },
  { key: "class2-wastewater-coll", label: "Class 2 Wastewater Collection", band: "class2" },
  { key: "class3-water", label: "Class 3 Water Treatment", band: "class3" },
  { key: "class3-ww", label: "Class 3 Wastewater Treatment", band: "class3" },
  { key: "class3-water-dist", label: "Class 3 Water Distribution and Supply", band: "class3" },
  { key: "class3-wastewater-coll", label: "Class 3 Wastewater Collection", band: "class3" },
  { key: "class4-water", label: "Class 4 Water Treatment", band: "class4" },
  { key: "class4-ww", label: "Class 4 Wastewater Treatment", band: "class4" },
  { key: "class4-water-dist", label: "Class 4 Water Distribution and Supply", band: "class4" },
  { key: "class4-wastewater-coll", label: "Class 4 Wastewater Collection", band: "class4" },
  { key: "wqa", label: "Water Quality Analyst", band: "wqa" },
];

const WESTERN_COURSES: CourseOption[] = [
  { key: "wpi-class1-water", label: "WPI Class 1 Water Treatment", band: "class1" },
  { key: "wpi-class1-wastewater", label: "WPI Class 1 Wastewater Treatment", band: "class1" },
  { key: "wpi-class1-water-dist", label: "WPI Class 1 Water Distribution", band: "class1" },
  { key: "wpi-class1-water-coll", label: "WPI Class 1 Wastewater Collection", band: "class1" },
  { key: "wpi-class2-water", label: "WPI Class 2 Water Treatment", band: "class2" },
  { key: "wpi-class2-wastewater", label: "WPI Class 2 Wastewater Treatment", band: "class2" },
  { key: "wpi-class2-water-dist", label: "WPI Class 2 Water Distribution", band: "class2" },
  { key: "wpi-class2-water-coll", label: "WPI Class 2 Wastewater Collection", band: "class2" },
  { key: "wpi-class3-water", label: "WPI Class 3 Water Treatment", band: "class3" },
  { key: "wpi-class3-wastewater", label: "WPI Class 3 Wastewater Treatment", band: "class3" },
  { key: "wpi-class3-water-dist", label: "WPI Class 3 Water Distribution", band: "class3" },
  { key: "wpi-class3-water-coll", label: "WPI Class 3 Wastewater Collection", band: "class3" },
  { key: "wpi-class4-water", label: "WPI Class 4 Water Treatment", band: "class4" },
  { key: "wpi-class4-wastewater", label: "WPI Class 4 Wastewater Treatment", band: "class4" },
  { key: "wpi-class4-water-dist", label: "WPI Class 4 Water Distribution", band: "class4" },
  { key: "wpi-class4-water-coll", label: "WPI Class 4 Wastewater Collection", band: "class4" },
];

/** Mirrors server/teams/teamFlexPricing.ts. Server pricing remains authoritative at checkout. */
const PRICES: Record<string, Record<CourseOption["band"], { three: number; six: number }>> = {
  ontario: {
    oit: { three: 3900, six: 4900 },
    class1: { three: 5900, six: 7900 },
    class2: { three: 8900, six: 11900 },
    class3: { three: 14900, six: 19900 },
    class4: { three: 17900, six: 23900 },
    wqa: { three: 8900, six: 11900 },
  },
  western: {
    oit: { three: 0, six: 0 },
    class1: { three: 8900, six: 11900 },
    class2: { three: 11900, six: 15900 },
    class3: { three: 14900, six: 19900 },
    class4: { three: 17900, six: 23900 },
    wqa: { three: 0, six: 0 },
  },
};

function getItemPrice(province: CanadianTeamRegion, band: CourseOption["band"], termMonths: 3 | 6): number {
  // Nova Scotia prepares with the shared WPI exam family, so it reads western prices.
  const price = PRICES[teamRegionExamFamily(province)][band];
  return termMonths === 3 ? price.three : price.six;
}

function formatCAD(cents: number): string {
  return new Intl.NumberFormat(currentSiteLanguage() === "fr" ? "fr-CA" : "en-CA", { style: "currency", currency: "CAD" }).format(cents / 100);
}

export function FlexOrderBuilder({ initialRegion = "ontario" }: { initialRegion?: CanadianTeamRegion } = {}) {
  const t = useT();
  const [province, setProvince] = useState<CanadianTeamRegion>(initialRegion);
  const [organizationName, setOrganizationName] = useState("");
  const [billingEmail, setBillingEmail] = useState("");
  const [managerEmail, setManagerEmail] = useState("");
  const [sameEmail, setSameEmail] = useState(true);
  const [items, setItems] = useState<FlexItem[]>([{ courseKey: "", termMonths: 3, quantity: 1 }]);
  const identity = trpc.teamFlex.checkoutIdentity.useQuery();
  const signedInEmail = identity.data?.managerEmail?.trim().toLowerCase() ?? "";
  const organizations = trpc.org.listManagedOrganizations.useQuery(undefined, { retry: false, enabled: !!signedInEmail });
  const [selectedOrgId, setSelectedOrgId] = useState<number | undefined>();
  const availability = trpc.stripe.getCommercialAvailability.useQuery(undefined, { staleTime: 60_000 });

  const availableKeys = useMemo(
    () => new Set((availability.data?.products ?? []).map((product) => product.key)),
    [availability.data?.products],
  );
  const courses = (province === "ontario" ? ONTARIO_COURSES : WESTERN_COURSES)
    // Nova Scotia does not certify Class IV distribution or Class IV collection,
    // so those courses never reach a Nova Scotia order.
    .filter((course) => province !== "nova-scotia" || isNovaScotiaCourseSupported(course.key))
    .filter((course) => availability.isLoading || availableKeys.has(course.key));
  const totalLicences = items.reduce((sum, item) => sum + item.quantity, 0);
  const discount = calculateBlendedDiscount(totalLicences);
  const lineItems = items.map((item) => {
    const course = courses.find((candidate) => candidate.key === item.courseKey);
    const unitPrice = course ? getItemPrice(province, course.band, item.termMonths) : 0;
    const discountedUnitPrice = Math.round(unitPrice * (1 - discount));
    return { ...item, unitPrice, discountedUnitPrice, lineTotal: discountedUnitPrice * item.quantity, label: course?.label ?? "" };
  });
  const subtotal = lineItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const total = lineItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const discountAmount = subtotal - total;

  const createOrder = trpc.teamFlex.createOrder.useMutation({
    onSuccess: (data) => { if (data.url) window.location.href = data.url; },
    onError: (error) => toast.error(error.message),
  });

  const addItem = () => setItems((current) => [...current, { courseKey: "", termMonths: 3, quantity: 1 }]);
  const removeItem = (index: number) => setItems((current) => current.filter((_, currentIndex) => currentIndex !== index));
  const updateItem = <K extends keyof FlexItem>(index: number, field: K, value: FlexItem[K]) => {
    setItems((current) => current.map((item, currentIndex) => currentIndex === index ? { ...item, [field]: value } : item));
  };

  const handleSubmit = () => {
    if (!organizationName.trim()) return toast.error(tr("Enter your organization name.", "Entrez le nom de votre organisation."));
    if (!billingEmail.trim() || !billingEmail.includes("@")) return toast.error(tr("Enter a valid billing email.", "Entrez un courriel de facturation valide."));
    const manager = signedInEmail || (sameEmail ? billingEmail : managerEmail);
    if (organizations.data && organizations.data.length > 1 && !selectedOrgId) return toast.error(tr("Choose the organization receiving these licences.", "Choisissez l'organisation qui recevra ces licences."));
    if (!manager.trim() || !manager.includes("@")) return toast.error(tr("Enter a valid manager email.", "Entrez un courriel de gestionnaire valide."));
    const validItems = items.filter((item) => item.courseKey && item.quantity > 0);
    if (validItems.length === 0) return toast.error(tr("Add at least one released course.", "Ajoutez au moins un cours offert."));
    if (validItems.length !== items.length) return toast.error(tr("Complete or remove every course row before checkout.", "Remplissez ou retirez chaque ligne de cours avant le paiement."));
    createOrder.mutate({
      organizationName: organizationName.trim(),
      orgId: selectedOrgId,
      managerEmail: manager.trim().toLowerCase(),
      billingEmail: billingEmail.trim().toLowerCase(),
      province,
      items: validItems,
      overlapAcknowledged: false,
    });
  };

  return (
    <Card className="teams-redesign__flex-order border-0 bg-white shadow-lg">
      <CardHeader>
        <CardTitle className="text-xl text-gray-900">{t("Build a Teams Flex order", "Préparer une commande Équipes Flex")}</CardTitle>
        <p className="text-sm text-gray-500">{t("Buy named, course-specific licences for 3 or 6 months. You can combine both terms in one order, and add more seats later as your team grows.", "Achetez des licences nominatives par cours, pour 3 ou 6 mois. Vous pouvez combiner les deux durées dans une même commande et ajouter des licences plus tard, à mesure que votre équipe grandit.")}</p>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-1.5">
          <Label htmlFor="flex-organization-name" className="font-medium text-gray-700">{t("Organization name", "Nom de l'organisation")}</Label>
          <Input id="flex-organization-name" aria-describedby="flex-organization-name-hint" value={organizationName} onChange={(event) => setOrganizationName(event.target.value)} placeholder={t("City or organization", "Ville ou organisation")} maxLength={200} />
          <p id="flex-organization-name-hint" className="text-xs text-gray-400">{t("For a new organization this name appears after payment. Adding licences to an existing team does not rename it.", "Pour une nouvelle organisation, ce nom s'affiche après le paiement. Ajouter des licences à une équipe existante ne la renomme pas.")}</p>
          {!!signedInEmail && organizations.data && organizations.data.length > 1 && <div className="space-y-1.5"><Label htmlFor="flex-existing-organization">{t("Existing organization", "Organisation existante")}</Label><Select value={selectedOrgId ? String(selectedOrgId) : undefined} onValueChange={value => setSelectedOrgId(Number(value))}><SelectTrigger id="flex-existing-organization"><SelectValue placeholder={t("Choose the team receiving licences", "Choisissez l'équipe qui recevra les licences")} /></SelectTrigger><SelectContent>{organizations.data.map(org => <SelectItem key={org.id} value={String(org.id)}>{org.name} ({org.status})</SelectItem>)}</SelectContent></Select></div>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="flex-region" className="font-medium text-gray-700">{t("Province or region", "Province ou région")}</Label>
          <Select value={province} onValueChange={(value) => { if (!isCanadianTeamRegion(value)) return; setProvince(value); setItems([{ courseKey: "", termMonths: 3, quantity: 1 }]); }}>
            <SelectTrigger id="flex-region" aria-describedby="flex-region-hint" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {CANADIAN_TEAM_REGION_VALUES.map((teamRegion) => <SelectItem key={teamRegion} value={teamRegion}>{frLabel(TEAM_REGION_LABELS[teamRegion])}</SelectItem>)}
            </SelectContent>
          </Select>
          <p id="flex-region-hint" className="text-xs text-gray-500">{t("Changing the region clears the course selections in this order.", "Changer de région efface les cours choisis dans cette commande.")}</p>
          {province === "nova-scotia" && <p className="text-xs leading-relaxed text-gray-500">{t("Nova Scotia operators prepare with the shared WPI exam content. Distribution and collection are certified to Class III.", "Les opérateurs de la Nouvelle-Écosse se préparent avec le contenu commun des examens WPI. La distribution et la collecte sont certifiées jusqu'à la classe III.")}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="flex-billing-email" className="font-medium text-gray-700">{t("Billing email", "Courriel de facturation")}</Label>
          <Input id="flex-billing-email" aria-describedby="flex-billing-email-hint" type="email" value={billingEmail} onChange={(event) => setBillingEmail(event.target.value)} placeholder={t("Where the invoice and receipt should go", "Où envoyer la facture et le reçu")} />
          <p id="flex-billing-email-hint" className="text-xs text-gray-400">{t("Stripe sends the receipt and paid invoice to this address.", "Stripe envoie le reçu et la facture acquittée à cette adresse.")}</p>
        </div>

        <div className="space-y-1.5">
          {signedInEmail ? <p className="text-sm text-gray-600">{t(`Manager: ${signedInEmail}. Signed-in purchases remain managed by your verified account. Billing may use another email. To name a different manager, sign out and use guest procurement for a new organization; this form cannot transfer an existing team.`, `Gestionnaire : ${signedInEmail}. Les achats faits en étant connecté restent gérés par votre compte vérifié. La facturation peut utiliser un autre courriel. Pour nommer un autre gestionnaire, déconnectez-vous et commandez comme invité pour une nouvelle organisation; ce formulaire ne peut pas transférer une équipe existante.`)}</p> : <><label className="flex cursor-pointer items-center gap-2 text-sm text-gray-600">
            <input type="checkbox" checked={sameEmail} onChange={(event) => setSameEmail(event.target.checked)} className="rounded border-gray-300" />
            {t("Manager email is the same as billing email", "Le courriel du gestionnaire est le même que celui de facturation")}
          </label>
          {!sameEmail && <div className="mt-2"><Label htmlFor="flex-manager-email" className="font-medium text-gray-700">{t("Manager email", "Courriel du gestionnaire")}</Label><Input id="flex-manager-email" aria-describedby="flex-manager-email-hint" type="email" value={managerEmail} onChange={(event) => setManagerEmail(event.target.value)} placeholder={t("Who will assign licences to operators", "Personne qui attribuera les licences aux opérateurs")} className="mt-1" /><p id="flex-manager-email-hint" className="mt-1 text-xs text-gray-400">{t("This person manages operator licences and the team dashboard.", "Cette personne gère les licences des opérateurs et le tableau de bord de l'équipe.")}</p></div>}
          </>}
        </div>

        <div className="space-y-3">
          <Label className="font-medium text-gray-700">{t("Course licences", "Licences de cours")}</Label>
          {items.map((item, index) => {
            const course = courses.find((candidate) => candidate.key === item.courseKey);
            const unitPrice = course ? getItemPrice(province, course.band, item.termMonths) : 0;
            return <div key={index} className="space-y-2 rounded-lg bg-gray-50 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <Select value={item.courseKey} onValueChange={(value) => updateItem(index, "courseKey", value)}>
                  <SelectTrigger aria-label={t(`Course for row ${index + 1}`, `Cours, ligne ${index + 1}`)} className="min-w-[200px] flex-1"><SelectValue placeholder={availability.isLoading ? t("Checking courses…", "Vérification des cours…") : t("Select a released course", "Choisir un cours offert")} /></SelectTrigger>
                  <SelectContent>{courses.map((option) => <SelectItem key={option.key} value={option.key}>{frLabel(option.label)}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={String(item.termMonths)} onValueChange={(value) => updateItem(index, "termMonths", Number(value) as 3 | 6)}>
                  <SelectTrigger aria-label={t(`Term for row ${index + 1}`, `Durée, ligne ${index + 1}`)} className="w-28"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="3">{t("3 months", "3 mois")}</SelectItem><SelectItem value="6">{t("6 months", "6 mois")}</SelectItem></SelectContent>
                </Select>
                <Input aria-label={t(`Quantity for row ${index + 1}`, `Quantité, ligne ${index + 1}`)} type="number" min={1} max={100} className="w-16 text-center" value={item.quantity} onChange={(event) => updateItem(index, "quantity", Math.max(1, Number.parseInt(event.target.value, 10) || 1))} />
                {items.length > 1 && <Button aria-label={t(`Remove course row ${index + 1}`, `Retirer la ligne ${index + 1}`)} variant="ghost" size="sm" className="teams-flex-remove h-8 px-2 text-red-500" onClick={() => removeItem(index)}>{t("Remove", "Retirer")}</Button>}
              </div>
              {item.courseKey && <div className="flex justify-between px-1 text-xs text-gray-500"><span>{formatCAD(unitPrice)} × {item.quantity}</span><span className="font-medium text-gray-700">{formatCAD(unitPrice * item.quantity)}</span></div>}
            </div>;
          })}
          <Button variant="outline" size="sm" onClick={addItem} className="text-xs">{t("Add another course or term", "Ajouter un autre cours ou une autre durée")}</Button>
        </div>

        <div className="space-y-2 border-t pt-4">
          <div className="flex justify-between text-sm"><span className="text-gray-600">{t(`Subtotal (${totalLicences} licence${totalLicences === 1 ? "" : "s"})`, `Sous-total (${totalLicences} licence${totalLicences === 1 ? "" : "s"})`)}</span><span className="font-medium">{formatCAD(subtotal)}</span></div>
          {discount > 0 && <div className="flex justify-between text-sm text-green-700"><span>{t(`Graduated order discount (${(discount * 100).toFixed(1)}% effective)`, `Rabais dégressif sur la commande (${(discount * 100).toFixed(1).replace(".", ",")} % effectif)`)}</span><span className="font-medium">−{formatCAD(discountAmount)}</span></div>}
          <div className="flex justify-between border-t pt-2 text-base font-bold"><span>{t("Total before tax", "Total avant taxes")}</span><span>{formatCAD(total)}</span></div>
          {discount > 0 && <p className="text-right text-xs text-green-600">{t(`You save ${formatCAD(discountAmount)} through volume pricing.`, `Vous économisez ${formatCAD(discountAmount)} grâce aux prix selon le volume.`)}</p>}
        </div>

        <Button className="teams-checkout-button w-full bg-gradient-to-r from-blue-600 to-blue-500 py-3 font-semibold text-white" onClick={handleSubmit} disabled={identity.isLoading || availability.isLoading || createOrder.isPending || total === 0}>
          {createOrder.isPending ? t("Creating secure checkout…", "Création du paiement sécurisé…") : t(`Proceed to secure checkout — ${formatCAD(total)}`, `Passer au paiement sécurisé — ${formatCAD(total)}`)}
        </Button>
        <p className="text-center text-xs text-gray-400">{t("Unused licences can be reassigned. Activate each pass within 12 months of payment fulfilment. The purchased 3- or 6-month study term starts on activation.", "Les licences inutilisées peuvent être réattribuées. Activez chaque laissez-passer dans les 12 mois suivant le paiement. La période d'étude de 3 ou 6 mois commence à l'activation.")}</p>
      </CardContent>
    </Card>
  );
}
