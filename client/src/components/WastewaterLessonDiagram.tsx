import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  BiologicalDiagram, NutrientDiagram, PrimaryDiagram, ScreeningDiagram,
  SecondaryClarifierDiagram, SludgeDiagram,
} from "./WastewaterDiagrams";
import {
  CSODiagram, ForceMainDiagram, GravitySewerDiagram, LiftStationDiagram,
  ManholeDiagram, SourcesDiagram,
} from "./CollectionDiagrams";
import "./WastewaterLessonDiagram.css";

type Stream = "treatment" | "collection";
type Visual = {
  Diagram: typeof ScreeningDiagram;
  title: string;
  note?: string;
  points: [id: string, label: string, detail: string][];
};

// Match the equipment and button IDs of the process diagrams. The lesson
// captions explain the drawing without carrying over regional design criteria.
const visuals: Record<Stream, Partial<Record<string, Visual>>> = {
  treatment: {
    "2": {
      Diagram: ScreeningDiagram,
      title: "What gets caught at the headworks?",
      points: [
        ["influent", "Raw Influent", "Wastewater brings both floating debris and heavy grit into the plant. They behave differently as the flow slows."],
        ["barscreen", "Bar Screen", "Large rags and wipes catch on the bars. As they accumulate, the water level upstream can rise."],
        ["finescreen", "Fine Screen", "Smaller openings intercept fibers that can pass between the coarse bars and foul equipment downstream."],
        ["gritchamber", "Grit Chamber", "Dense particles such as sand settle here while lighter organic material continues toward treatment."],
        ["gritpump", "Grit Pump", "The pump moves settled grit and water to a separator. Removing grit protects downstream equipment from abrasion."],
      ],
    },
    "3": {
      Diagram: BiologicalDiagram,
      title: "Inside an aeration basin",
      points: [
        ["return", "RAS Return", "Return activated sludge carries settled solids from the secondary clarifier back into the basin."],
        ["aerator", "Air Diffusers", "The diffusers spread air through the water. Bubbles transfer oxygen and help keep solids suspended."],
        ["mlss", "MLSS Zone", "Mixed liquor suspended solids include both biological material and inert particles. The concentration alone cannot tell you how active the biomass is."],
        ["blower", "Blower", "The blower supplies compressed air. Its airflow reading tells you how much air enters the system, while the sensor measures oxygen in the water."],
        ["do_sensor", "DO Sensor", "The example shows 2.1 mg/L of dissolved oxygen at one point. Conditions can differ across the basin."],
      ],
    },
    "4": {
      Diagram: SecondaryClarifierDiagram,
      title: "Where do the settled solids go?",
      points: [
        ["ras", "RAS Pump", "The return activated sludge pump circulates settled solids back to aeration. Those solids remain in the treatment system."],
        ["blanket", "Sludge Blanket", "This layer forms as solids settle. A rising blanket leaves less clear water between the solids and the outlet."],
        ["scraper2", "Sludge Scraper", "The scraper moves settled solids toward the collection point. A fault can leave solids stranded on the tank floor."],
        ["was", "WAS Pump", "Waste activated sludge leaves the treatment loop for solids handling. This is one way solids leave the system inventory."],
        ["effweir", "Effluent Weir", "Clarified water flows over the weir. Solids that escape here contribute to the suspended solids measured downstream."],
      ],
    },
    "5": {
      Diagram: NutrientDiagram,
      title: "Follow nitrogen and phosphorus",
      points: [
        ["anaerobic", "Anaerobic Zone", "This zone has little dissolved oxygen or nitrate. Phosphate release here can be part of the phosphorus removal process."],
        ["anoxic", "Anoxic Zone", "The recycle stream brings nitrate into a low-oxygen zone. Denitrification converts nitrate to nitrogen gas."],
        ["aerobic", "Aerobic Zone", "Oxygen supports nitrification. Ammonia becomes nitrite and then nitrate, which can travel back in the recycle stream."],
        ["chemfeed", "Chem P Removal", "Chemical precipitation binds dissolved phosphorus into solids. Those solids still need to be separated from the water."],
      ],
    },
    "6": {
      Diagram: SludgeDiagram,
      title: "From liquid sludge to dewatered solids",
      note: "The digester readings are examples. The temperature shown is 95°F (35°C).",
      points: [
        ["thickener", "Sludge Thickener", "Removing some water reduces the volume sent to the digester. The same dry mass can occupy a smaller volume."],
        ["digester", "Anaerobic Digester", "Digestion stabilizes organic material and releases gas. This changes the mass of volatile solids remaining in the sludge."],
        ["biogas", "Biogas Recovery", "The gas stream leaves the top of the digester. Its methane content gives it value as a potential energy source."],
        ["dewatering", "Dewatering Press", "The press separates liquid from a more concentrated cake. The separated liquid can return a load to the plant."],
        ["biosolids", "Biosolids", "The cake is easier to transport. Its appearance alone cannot establish whether it meets requirements for a particular use."],
      ],
    },
    "7": {
      Diagram: PrimaryDiagram,
      title: "Trace flow through a primary clarifier",
      points: [
        ["inlet3", "Inlet", "At a fixed tank volume, doubling the inlet flow cuts theoretical detention time in half. Uneven distribution can shorten some flow paths further."],
        ["scum", "Scum Skimmer", "Floating material travels along the surface. The skimmer collects it before it can reach the outlet."],
        ["scraper2", "Sludge Scraper", "Follow the bottom route for settled material. The scraper directs it toward the hopper as water flows toward the weir."],
        ["hopper2", "Sludge Hopper", "The hopper concentrates sludge for withdrawal. Include the water in that withdrawal when balancing flows around the tank."],
        ["weir2", "Effluent Weir", "Divide effluent flow by the active weir length for weir loading. Surface overflow rate uses the tank surface area instead."],
      ],
    },
  },
  collection: {
    "2": {
      Diagram: SourcesDiagram,
      title: "From a building to the sewer main",
      points: [
        ["house_drain", "Building Drain", "Several fixtures share this drain. A blockage downstream of their junction can affect multiple fixtures at once."],
        ["lateral_pipe", "Lateral Pipe", "The lateral connects the building to the main. Check local records to identify who maintains each section."],
        ["cleanout", "Cleanout", "The capped access point allows inspection or cleaning of the connected pipe. Its location helps identify the reach served."],
        ["backwater_valve", "Backwater Valve", "This valve helps prevent reverse flow into a building during a surcharge. When closed, it also limits drainage from the protected fixtures."],
      ],
    },
    "3": {
      Diagram: GravitySewerDiagram,
      title: "Read a gravity sewer profile",
      points: [
        ["pipe_section", "Pipe Cross-Section", "The pipe is partly full. To find flow from average velocity, use only the cross-sectional area occupied by water."],
        ["flow_arrow", "Flow Direction", "The arrow follows the downhill route in this example. Ground slope alone can be misleading because burial depth varies."],
        ["manhole_conn", "Manhole Connection", "Compare pipe bottom elevations at consecutive manholes. The drop divided by horizontal run gives the slope as a fraction."],
      ],
    },
    "4": {
      Diagram: CSODiagram,
      title: "Wet weather in a combined sewer",
      note: "This system carries stormwater and sewage together by design. Separate sanitary sewers have a different purpose.",
      points: [
        ["regulator", "CSO Regulator", "Dry-weather flow goes to treatment. When storm flow exceeds available capacity, a combined sewer overflow can occur."],
        ["storage", "Storage Tunnel", "Temporary storage holds part of the peak flow for later treatment. A second storm may arrive before that space is available again."],
        ["rtc", "Real-Time Control", "Measurements throughout the network help operators identify where storage remains available as a storm moves across the service area."],
      ],
    },
    "5": {
      Diagram: LiftStationDiagram,
      title: "What makes a lift station run?",
      points: [
        ["wet_well", "Wet Well", "The level rises whenever inflow exceeds pumping. Even a running pump may struggle to keep up during peak flow."],
        ["float_switch", "Level Controls", "Level signals tell the controller when pumping is needed. A start signal alone cannot confirm that flow increased."],
        ["submersible", "Duty Pump", "The duty pump normally starts first. When discharge exceeds inflow, the wet well level falls."],
        ["standby_pump", "Standby Pump", "A second pump provides backup. Some stations alternate the lead assignment so both pumps share running time."],
        ["generator", "Generator", "Backup power can support pumping during a utility outage. A generator running signal and actual pump discharge are separate observations."],
      ],
    },
    "6": {
      Diagram: ForceMainDiagram,
      title: "Trace the pressurized discharge",
      note: "The illustrated minimum of 0.9 m/s is about 3 ft/s. Design criteria vary by system.",
      points: [
        ["fm_pipe", "Force Main", "Pump pressure carries flow over rising terrain. The pump must overcome the elevation difference and losses along the pipe."],
        ["air_release", "Air Release Valve", "Air can collect at high points and restrict flow. This valve provides a path for accumulated air to escape."],
        ["fm_isolation", "Isolation Valve", "An isolation valve separates sections for maintenance. Its indicated position alone cannot establish that the pipe is depressurized."],
      ],
    },
    "7": {
      Diagram: ManholeDiagram,
      title: "Read a manhole inspection record",
      points: [
        ["frame_cover", "Frame & Cover", "A damaged cover or a low frame can admit stormwater. Document its condition and the slope of the pavement around it."],
        ["steps", "Manhole Steps", "Missing or corroded steps are hazards to record. Visible steps give no assurance that entry is safe or authorized."],
        ["invert", "Invert Channel", "The channel guides flow across the base. A damaged channel can retain debris, so distinguish the defect from the deposits it collects."],
        ["drop_conn", "Drop Connection", "A drop carries flow from a high inlet to the lower channel. Identify the incoming pipe when reporting a defect at this connection."],
      ],
    },
  },
};

export default function WastewaterLessonDiagram({ stream, area }: { stream: Stream; area: string }) {
  const visual = visuals[stream][area];
  return visual?.Diagram ? <DiagramTour key={stream + area} {...visual} /> : null;
}

function DiagramTour({ Diagram, title, note, points }: Visual) {
  const [index, setIndex] = useState(0);
  const viewport = useRef<HTMLDivElement>(null);
  const selected = points[index];

  useEffect(() => {
    const panel = viewport.current;
    const marker = panel?.querySelector('[aria-pressed="true"]');
    if (!panel || !marker || panel.scrollWidth <= panel.clientWidth) return;
    const bounds = marker.getBoundingClientRect();
    panel.scrollLeft += bounds.left - panel.getBoundingClientRect().left + (bounds.width - panel.clientWidth) / 2;
  }, [index]);

  function advance(direction: number) {
    const start = index < 0 && direction < 0 ? 0 : index;
    setIndex((start + direction + points.length) % points.length);
  }

  return (
    <figure className="ww-lesson">
      <figcaption>
        <strong>{title}</strong>
        <span>Select a label or use the arrows to explore.</span>
      </figcaption>
      <div ref={viewport} className="ww-lesson-view" role="group" aria-label={title}>
        <Diagram active={selected?.[0] ?? null} color="#0b6377"
          onClick={id => setIndex(points.findIndex(point => point[0] === id))} />
      </div>
      <div className="ww-lesson-controls">
        <button type="button" aria-label="Previous diagram label" onClick={() => advance(-1)}>
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <span>{selected ? `${index + 1} of ${points.length}` : "Overview"}</span>
        <button type="button" aria-label="Next diagram label" onClick={() => advance(1)}>
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </div>
      <div className="ww-lesson-detail" aria-live="polite" aria-atomic="true">
        <strong>{selected?.[1] ?? "Explore the diagram"}</strong>
        {selected?.[2] ?? "Choose a label to see what the component does."}
      </div>
      {note && <small>{note}</small>}
    </figure>
  );
}
