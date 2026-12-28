// Send the checkout reference in a request body and include the browser
// Origin on US offer reads even when the managed gateway rewrites Host.
// A signed mock receipt can reach 64,000 characters. Keep it out of URLs.
export function usesPostQuery(procedure: string) {
  return procedure === "exam.recoverMock" ||
    procedure === "teamFlex.checkoutOrganizations" || procedure === "teamFlex.checkoutStatus" ||
    procedure === "usTeam.offer" || procedure === "usTeam.checkoutStatus";
}
