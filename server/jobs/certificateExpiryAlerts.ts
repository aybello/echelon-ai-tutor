/**
 * Certificate Expiry Alert Job
 * Runs daily (managed job "certificate-expiry-alerts"). For every tracked
 * operator certificate, when today is exactly 90, 60, 30, 7, or 0 days before
 * its expiry date, it emails the organization's managers and the operator.
 * Every successful send is logged in certificate_alerts, keyed by
 * (certificate, threshold, expiry date, recipient), so a re-run the same day
 * never sends a duplicate, and a renewal (new expiry date) starts a fresh
 * alert cycle.
 */
import { and, eq, gte, isNull, lte, or } from "drizzle-orm";
import { certificateAlerts, certificates } from "../../drizzle/schema";
import {
  certificateTypeLabel,
  courseKeyForCertificateType,
  daysUntilExpiry,
  dueAlertThreshold,
  parseUsLicense,
} from "../../shared/certificates";
import { SITE_ORIGINS } from "../../shared/sitePolicy";
import { getCourseByKey } from "../../shared/courseRegistry";
import {
  findUserIdByEmail,
  getAlertRecipients,
  claimAlertSend,
  markAlertFailed,
  markAlertSent,
  markAlertUncertain,
} from "../certificates/certificateService";
import { getDb } from "../db";
import { sendCertificateExpiryEmail } from "../email";

const DAY_MS = 24 * 60 * 60 * 1000;

export async function runCertificateExpiryAlerts(
  assertOwned: () => Promise<void> = async () => {}
): Promise<{ sent: number; considered: number; errors: string[] }> {
  const db = await getDb();
  if (!db) return { sent: 0, considered: 0, errors: ["Database unavailable"] };
  const errors: string[] = [];
  let sent = 0;
  let considered = 0;

  const now = new Date();
  const todayStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  const windowStart = new Date(todayStart.getTime() - 7 * DAY_MS);
  const windowEnd = new Date(todayStart.getTime() + 91 * DAY_MS - 1);

  const rows = await db
    .select()
    .from(certificates)
    .where(
      and(
        gte(certificates.expiresAt, windowStart),
        lte(certificates.expiresAt, windowEnd)
      )
    );

  const canadianSite = process.env.FRONTEND_URL ?? SITE_ORIGINS.CA;
  const retryProjection = {
    certificateId: certificateAlerts.certificateId,
    thresholdDays: certificateAlerts.thresholdDays,
    expiresAt: certificateAlerts.expiresAt,
    recipientEmail: certificateAlerts.recipientEmail,
  };
  const [failedRetryRows, pendingRetryRows] = await Promise.all([
    db
      .select(retryProjection)
      .from(certificateAlerts)
      .where(eq(certificateAlerts.status, "failed")),
    db
      .select(retryProjection)
      .from(certificateAlerts)
      .where(
        and(
          eq(certificateAlerts.status, "pending"),
          or(
            isNull(certificateAlerts.leaseUntil),
            lte(certificateAlerts.leaseUntil, now)
          )
        )
      ),
  ]);
  const retryLedgerRows = [...failedRetryRows, ...pendingRetryRows];
  const retryThresholds = new Map<number, Set<number>>();
  const retryRecipients = new Map<string, Set<string>>();
  for (const alert of retryLedgerRows) {
    const set = retryThresholds.get(alert.certificateId) ?? new Set<number>();
    set.add(alert.thresholdDays);
    retryThresholds.set(alert.certificateId, set);
    const retryKey = `${alert.certificateId}:${alert.thresholdDays}:${alert.expiresAt.getTime()}`;
    const emails = retryRecipients.get(retryKey) ?? new Set<string>();
    emails.add(alert.recipientEmail.toLowerCase());
    retryRecipients.set(retryKey, emails);
  }
  const retryCertificates = await Promise.all(
    [...retryThresholds.keys()].map(async certificateId => {
      const [cert] = await db
        .select()
        .from(certificates)
        .where(eq(certificates.id, certificateId))
        .limit(1);
      return cert ?? null;
    })
  );
  const workRows = [...rows];
  for (const cert of retryCertificates) {
    if (cert && !workRows.some(row => row.id === cert.id)) workRows.push(cert);
  }

  for (const cert of workRows) {
    await assertOwned();
    const days = daysUntilExpiry(cert.expiresAt, now);
    const thresholdCandidates = new Set<number>();
    const dueThreshold = dueAlertThreshold(days);
    if (dueThreshold !== null) thresholdCandidates.add(dueThreshold);
    for (const retryThreshold of retryThresholds.get(cert.id) ?? []) {
      const matchingLedgerRow = retryLedgerRows.some(
        alert =>
          alert.certificateId === cert.id &&
          alert.thresholdDays === retryThreshold &&
          alert.expiresAt.getTime() === cert.expiresAt.getTime()
      );
      if (matchingLedgerRow) thresholdCandidates.add(retryThreshold);
    }
    if (thresholdCandidates.size === 0) continue;
    const [live] = await db
      .select()
      .from(certificates)
      .where(eq(certificates.id, cert.id))
      .limit(1);
    if (!live || live.expiresAt.getTime() !== cert.expiresAt.getTime())
      continue;
    considered += 1;
    const currentCert = live;
    const us = !!parseUsLicense(currentCert.certificateType);
    const siteUrl = us ? SITE_ORIGINS.US : canadianSite;

    for (const threshold of thresholdCandidates) {
      // The job runs daily. Allow the next run to recover failed US deliveries
      // for the original recipients only. Keep the ledger key but recalculate
      // the visible countdown. Never stack thresholds or send past expiry.
      if (us && threshold !== dueThreshold &&
          (dueThreshold !== null || days < 0 || threshold !== days + 1 || dueAlertThreshold(threshold) === null)) continue;
      let recipients: Awaited<ReturnType<typeof getAlertRecipients>>;
      try {
        recipients = await getAlertRecipients(db, currentCert);
      } catch (error) {
        errors.push(
          `Certificate ${cert.id}: could not resolve alert recipients (${error instanceof Error ? error.message : String(error)})`
        );
        continue;
      }

      const allTargets: Array<{ email: string; isOperator: boolean }> = [
        ...recipients.managerEmails.map(email => ({
          email,
          isOperator: false,
        })),
        ...(recipients.operatorEmail
          ? [{ email: recipients.operatorEmail, isOperator: true }]
          : []),
      ];
      const thresholdIsDueToday = dueThreshold === threshold;
      const retryKey = `${currentCert.id}:${threshold}:${currentCert.expiresAt.getTime()}`;
      const retryEmails = retryRecipients.get(retryKey) ?? new Set<string>();
      const targets = thresholdIsDueToday
        ? allTargets
        : allTargets.filter(target => retryEmails.has(target.email.toLowerCase()));
      const seen = new Set<string>();
      for (const target of targets) {
        const email = target.email.toLowerCase();
        if (seen.has(email)) continue;
        seen.add(email);
        try {
          await assertOwned();
          const claim = await claimAlertSend(db, {
            certificateId: currentCert.id,
            thresholdDays: threshold,
            expiresAt: currentCert.expiresAt,
            recipientEmail: email,
            recipientUserId: await findUserIdByEmail(db, email),
          });
          if (!claim) continue;
          let deliveryAccepted = false;
          try {
            const [fresh] = await db
              .select()
              .from(certificates)
              .where(eq(certificates.id, currentCert.id))
              .limit(1);
            const freshRecipients = fresh
              ? await getAlertRecipients(db, fresh)
              : null;
            const freshCourseKey = fresh
              ? courseKeyForCertificateType(fresh.certificateType)
              : null;
            const freshQuizPath = freshCourseKey
              ? getCourseByKey(freshCourseKey)?.quizPath
              : null;
            const freshCourseUrl = freshQuizPath
              ? `${siteUrl}${freshQuizPath}`
              : undefined;
            const recipientStillAuthorized = freshRecipients
              ? target.isOperator
                ? freshRecipients.operatorEmail?.toLowerCase() === email
                : freshRecipients.managerEmails.some(
                    managerEmail => managerEmail.toLowerCase() === email
                  )
              : false;
            if (
              !fresh ||
              fresh.expiresAt.getTime() !== currentCert.expiresAt.getTime() ||
              fresh.certificateType !== currentCert.certificateType ||
              fresh.organizationId !== currentCert.organizationId ||
              fresh.version !== currentCert.version ||
              (us && daysUntilExpiry(fresh.expiresAt, new Date()) !== days) ||
              !recipientStillAuthorized
            ) {
              await markAlertFailed(
                db,
                claim.id,
                claim.token,
                "Certificate or recipient authorization changed before delivery."
              );
              continue;
            }
            if (!fresh || !freshRecipients) continue;
            await assertOwned();
            await sendCertificateExpiryEmail({
              email,
              orgName: freshRecipients.orgName,
              operatorName: fresh.operatorName,
              certificateLabel: certificateTypeLabel(fresh.certificateType),
              certificateNumber: fresh.certificateNumber,
              expiresAt: fresh.expiresAt,
              thresholdDays: us ? days : threshold,
              isOperator: target.isOperator,
              courseUrl: freshCourseUrl,
              dashboardUrl: target.isOperator
                ? `${siteUrl}/account`
                : `${siteUrl}/team${us ? "#certificates" : ""}`,
            });
            deliveryAccepted = true;
            let finalized = false;
            try {
              finalized = await markAlertSent(db, claim.id, claim.token);
            } catch {
              // A provider-accepted message must never enter the ordinary
              // retryable failure path when ledger finalization throws.
              finalized = false;
            }
            if (finalized) {
              sent += 1;
            } else {
              let uncertaintyRecorded = false;
              try {
                uncertaintyRecorded = await markAlertUncertain(
                  db,
                  claim.id,
                  claim.token,
                  "SMTP accepted the message but alert ledger finalization was not confirmed; automatic retry disabled."
                );
              } catch {
                // There is no safe database transition to make if both
                // finalization writes fail. Surface the condition instead of
                // pretending this is a normal retryable send failure.
              }
              throw new Error(
                uncertaintyRecorded
                  ? "Alert delivery is uncertain; automatic retry disabled."
                  : "Alert delivery is uncertain and could not be fenced; manual reconciliation required."
              );
            }
          } catch (sendError) {
            if (!deliveryAccepted) {
              await markAlertFailed(
                db,
                claim.id,
                claim.token,
                sendError instanceof Error ? sendError.message : String(sendError)
              );
            }
            throw sendError;
          }
        } catch (error) {
          errors.push(
            `Certificate ${cert.id} to ${email}: ${error instanceof Error ? error.message : String(error)}`
          );
        }
      }
    }
  }

  if (sent > 0)
    console.log(
      `[certificate-expiry-alerts] sent ${sent} alert(s) across ${considered} certificate(s) at a threshold today`
    );
  return { sent, considered, errors };
}
