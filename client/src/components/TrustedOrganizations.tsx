import type { CSSProperties } from "react";
import { customers } from "@/lib/trustedOrganizations";
import { useT } from "@/lib/siteLanguage";
import "./TrustedOrganizations.css";

function OrganizationMark({ organization }: { organization: (typeof customers)[number] }) {
  return (
    <figure className={`trusted-organizations-mark trusted-organizations-mark--${organization.slug}`}>
      <div className="trusted-organizations-logo">
        {organization.logoDisplayAllowed === true && (
          <img
            src={organization.runtimeUrl}
            alt={`${organization.name} logo`}
            width={organization.width}
            height={organization.height}
            loading="eager"
            decoding="async"
          />
        )}
      </div>
      <figcaption>{organization.name}</figcaption>
    </figure>
  );
}

export default function TrustedOrganizations() {
  const t = useT();
  const heading = t("Used by operators at", "Utilisé par des opérateurs de");
  const label = t("Customer organizations", "Organisations clientes");
  return (
    <section className="trusted-organizations" aria-label={label}>
      <div className="trusted-organizations-inner">
        <div className="trusted-organizations-customers" role="group" aria-labelledby="trusted-organizations-title">
          <div className="trusted-organizations-intro">
            <h2 id="trusted-organizations-title" className="trusted-organizations-heading">{heading}</h2>
          </div>
          <div className="trusted-organizations-viewport">
            <div className="trusted-organizations-track" style={{ "--customer-count": customers.length } as CSSProperties}>
              {[false, true].map(duplicate => (
                <ul
                  key={String(duplicate)}
                  className="trusted-organizations-list"
                  aria-hidden={duplicate ? true : undefined}
                  role={duplicate ? "presentation" : undefined}
                >
                  {customers.map(organization => (
                    <li key={organization.slug}><OrganizationMark organization={organization} /></li>
                  ))}
                </ul>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
