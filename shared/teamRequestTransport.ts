// Send the checkout reference in a request body and include the browser
// Origin on US offer reads even when the managed gateway rewrites Host.
export function teamPostQuery(procedure: string) {
  return procedure === "teamFlex.checkoutOrganizations" || procedure === "teamFlex.checkoutStatus" ||
    procedure === "usTeam.offer" || procedure === "usTeam.checkoutStatus";
}
