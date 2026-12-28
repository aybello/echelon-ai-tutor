// Send the checkout reference in a request body and include the browser
// Origin on US offer reads even when the managed gateway rewrites Host.
// A course check may carry a learner email and a signed pass.
// A signed mock receipt can reach 64,000 characters. Keep it out of URLs.
export function usesPostQuery(procedure: string) {
  return procedure === "stripe.checkAccess" || procedure === "exam.recoverMock" ||
    procedure === "teamFlex.checkoutOrganizations" || procedure === "teamFlex.checkoutStatus" ||
    procedure === "usTeam.offer" || procedure === "usTeam.checkoutStatus";
}
