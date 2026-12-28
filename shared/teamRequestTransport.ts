// Send the checkout reference in a request body and include the browser
// Origin on US offer reads even when the managed gateway rewrites Host.
// A signed mock receipt can be 64 KB. Keep it and any access token out of
// URLs and below HTTP request-line limits by using the same isolated POST.
export function teamPostQuery(procedure: string) {
  return procedure === "teamFlex.checkoutOrganizations" || procedure === "teamFlex.checkoutStatus" ||
    procedure === "usTeam.offer" || procedure === "usTeam.checkoutStatus" ||
    procedure === "exam.recoverMock";
}
