import { useId } from "react";

/** Cutaway of the high-lift unit, with its seven backward-swept vanes. */
function HighLiftPump({blue, metal}: {blue: string; metal: string}) {
  return <>
    <ellipse cx="180" cy="115" rx="135" ry="11" fill="#254968" opacity=".12"/>
    <path d="M54 110l17-9h233l-17 9v9H54Z" fill="#345974"/>
    <path d="M54 110l17-9h233l-17 9Z" fill="#aac4d2"/>
    <path d="M287 110l17-9v9l-17 9Z" fill="#1e415f"/>
    <path d="M77 107l9-19h57l9 19ZM210 107l6-18h59l6 18Z" fill="#173b5a"/>
    {/* Ribbed motor, junction box and yellow coupling guard */}
    <rect x="261" y="44" width="40" height="49" rx="14" fill={blue}/>
    <rect x="197" y="38" width="88" height="61" rx="15" fill="#164c73"/>
    <rect x="204" y="40" width="73" height="57" rx="8" fill={blue}/>
    {[46,53,60,67,74,81,88,94].map(y=><g key={y}>
      <path d={`M218 ${y}h55`} stroke="#113e66" strokeWidth="4" strokeLinecap="round"/>
      <path d={`M218 ${y-1}h55`} stroke="#69b5dd" strokeWidth="2" strokeLinecap="round"/>
    </g>)}
    <rect x="226" y="24" width="35" height="17" rx="3" fill="#1c567d"/>
    <rect x="223" y="23" width="41" height="5" rx="2" fill="#5d94ae"/>
    <path d="M233 34h19" stroke="#e1eef5" strokeWidth="4"/>
    <ellipse cx="205" cy="69" rx="12" ry="28" fill="#123855"/>
    <rect x="154" y="54" width="50" height="31" rx="5" fill="#cd7528"/>
    <rect x="154" y="54" width="50" height="24" rx="5" fill="#f9b436"/>
    <path d="M164 58h36" stroke="#ffe9a1" strokeWidth="3"/>
    <path d="M177 67h19m-19 5h19" stroke="#81471b" strokeWidth="2.5" strokeLinecap="round"/>
    {/* Tangential discharge and exposed impeller */}
    <rect x="101" y="27" width="72" height="84" rx="36" fill={blue}/>
    <path d="M138 17h28v35h-28Z" fill={metal}/>
    <path d="M134 49h35l4 16h-39Z" fill={blue}/>
    <path d="M135 17h34v9h-34Z" fill={blue}/>
    <ellipse cx="152" cy="17" rx="17" ry="5" fill="#467fa2"/>
    <ellipse cx="152" cy="17" rx="12" ry="3" fill="#123855"/>
    <g transform="translate(107 69) scale(.93 1)">
      <circle r="44" fill="#144569"/>
      <circle r="40" stroke="#4490b8" strokeWidth="5" fill="#123550"/>
      <circle r="34" fill="#1e93b5" stroke="#c5edff" strokeWidth="2"/>
      <circle r="29" fill="#9a5125" stroke="#ffd782" strokeWidth="2"/>
      {Array.from({length: 7}, (_,i)=><g key={i} transform={`rotate(${i*360/7})`}>
        <path d="M7 0Q24 1 17 23Q19 7 7 5Z" fill="#f6b331" stroke="#ffda7e" strokeWidth="1.5"/>
        <circle cx="40" r="2.2" fill="#e4f6ff"/>
      </g>)}
      <circle r="8" fill="#113e66" stroke="#f8ce71" strokeWidth="2"/>
      <path d="M-4 0l2-3.5h4L4 0 2 3.5h-4Z" fill={metal}/>
    </g>
  </>;
}

/** Drinking water incidents drawn at card size. */
export default function IncidentIllustration({id}: {id: string}) {
  const uid = useId();
  const metal = 'url(#' + uid + '-metal)';
  const blue = 'url(#' + uid + '-blue)';
  const pump = id === "summit-pump-cavitation";
  const chemical = id === "millbrook-chemical-dosing";
  const main = id === "riverside-main-break";
  return (
    <svg className="ec-art" viewBox="0 0 360 134" aria-hidden="true" focusable="false"
      style={{background: pump ? '#fbf2e2' : chemical ? '#e4f4f4' : main ? '#e3effe' : '#eaeefa'}}>
      <defs>
        <linearGradient id={uid + '-metal'}>
          <stop stopColor="#91adbb"/><stop offset=".26" stopColor="#f8fcfe"/>
          <stop offset=".56" stopColor="#d7e6ed"/><stop offset="1" stopColor="#7298ad"/>
        </linearGradient>
        <linearGradient id={uid + '-blue'} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#438fc3"/><stop offset=".2" stopColor="#81bee2"/>
          <stop offset=".52" stopColor="#146ca2"/><stop offset="1" stopColor="#174973"/>
        </linearGradient>
      </defs>
      <g fill="none" stroke="#799abb" opacity=".14">
        {[0,1,2,3,4,5,6,7].map(i=><path key={i} d="M-30 96Q50 16 145 65T390 17" transform={'translate(0 '+ (i*10 - 14)+')'}/>)}
      </g>
      {pump ? <HighLiftPump blue={blue} metal={metal}/> : chemical ? <>
        <ellipse cx="178" cy="114" rx="123" ry="12" fill="#346187" opacity=".09"/>
        <path d="M72 94l61-30 152 24-63 35z" fill="#aec8d2"/>
        <path d="M72 88l61-30 152 24-63 35z" fill="#f8fdff"/>
        <path d="M72 88l150 29v6L72 94z" fill="#9bb4c2"/>
        {[0,1].map(i=><g key={i} transform={'translate('+(116+i*64)+' '+(40+i*10)+')'}>
          <path d="M-29 0V45a29 10 0 0 0 58 0V0" fill={metal} stroke="#92aebb"/>
          <ellipse rx="29" ry="10" fill="#f7fbff" stroke="#a5bdc7"/>
          <ellipse rx="24" ry="7" fill="#dbe7ec"/>
          <path d="M-29 25v16a29 10 0 0 0 58 0V25a29 10 0 0 1-58 0" fill={i?'#0e8292':'#2268a3'}/>
          <path d="M-18 15v28" stroke="white" strokeWidth="5"/>
          <path d="M-18 24v18" stroke="#f3ae39" strokeWidth="3"/>
          <path d="M-7-8V0Q0 5 7 0V-8" fill="#254b68"/><ellipse cy="-8" rx="7" ry="3" fill="#55819a"/>
        </g>)}
        <path d="M116 32V18h72q9 0 9 8v5M180 42V29h64v41" fill="none" stroke="#305f81" strokeWidth="5" strokeLinejoin="round"/>
        <path d="M226 87L246 76 261 81V95L243 105 226 101Z" fill="#173f5f"/>
        <path d="M230 75v20q16 9 23 0V75Z" fill={blue}/>
        <path d="M224 52l12-7 21 5-11 7Z" fill="#ffcf72"/>
        <path d="M224 52v23l22 5V57Z" fill="#eeaa3b"/><path d="M246 57l11-7v23l-11 7" fill="#be6b24"/>
        <rect x="228" y="59" width="13" height="8" rx="1" fill="#163c56" transform="rotate(10 228 59)"/>
        <circle cx="233" cy="71" r="2" fill="#f9fcff"/>
        <path d="M250 84h29V32" stroke="#386783" strokeWidth="5" fill="none"/>
        <circle cx="279" cy="31" r="12" fill="#244860"/><circle cx="279" cy="31" r="9" fill="white"/>
        <path d="M279 32l-5-5" stroke="#d66038" strokeWidth="2"/>
      </> : main ? <>
        <ellipse cx="179" cy="108" rx="140" ry="12" fill="#2a5e89" opacity=".09"/>
        <path d="M38 103Q63 82 132 84Q138 68 169 72T283 98Q287 118 167 119T38 103Z" fill="#97d8ee"/>
        <path d="M112 110q68 12 124-4m-89-4q30 8 59 0" stroke="white" strokeWidth="2" fill="none"/>
        <g transform="rotate(-5 180 78)">
          <path d="M54 56h107l-7 14 11 9-11 6 8 15H54Q35 81 54 56Z" fill={blue}/>
          <path d="M197 56h104v44H196l10-13-10-10 8-9Z" fill={blue}/>
          <ellipse cx="301" cy="78" rx="10" ry="22" fill="#215073"/>
          <ellipse cx="301" cy="78" rx="7" ry="17" fill="#122e49"/>
          {[70,82,129,222,267,279].map(x=><g key={x}>
            <path d={'M'+x+' 55q-18 22 0 46'} stroke="#194c76" strokeWidth="10" fill="none"/>
            <path d={'M'+(x-2)+' 55q-18 22 0 46'} stroke="#7ba6c3" strokeWidth="5" fill="none"/>
            <circle cx={x-10} cy="73" r="2.5" fill="#e0eff9"/>
          </g>)}
        </g>
        <path d="M160 105q21-70-35-68 51-10 50 38Q164 3 205 14q-30 9-21 54 25-52 48-32-34-5-42 49l14 21q-24 7-44-1Z" fill="#35a9dc"/>
        <path d="M165 103q16-40-13-58m30 51q-14-53 4-73m2 61q3-30 22-42" stroke="#e2fbff" strokeWidth="3" strokeLinecap="round" fill="none"/>
        <path d="M128 28l-6-2m25-5-7-5m87 10 7-5m-17 33 5-2m-64-22-1-6m51-10 5-5" stroke="#42a6d6" strokeWidth="5" strokeLinecap="round"/>
      </> : <>
        <path d="M0 111L64 84l58 14 56-19 57 19 69-27 56 25v38H0" fill="#bed5e7"/>
        <path d="M0 119q75-30 155-13t205-5v33H0Z" fill="#a5c5d7"/>
        {[54,88,271,309].map((x,i)=><g key={x} transform={'translate('+x+' '+(i%2?82:91)+')'}>
          <path d="M0 26V8" stroke="#506976" strokeWidth="4"/>
          <path d="M-12 12 0-22 12 12Q0 20-12 12" fill="#357e82"/>
          <path d="M0-22 0 16Q7 16 12 12" fill="#186570"/>
        </g>)}
        {[0,1].map(i=><g key={i} transform={'translate('+(85+i*131)+' '+(i?89:94)+')'}>
          <path d="M0 0l19-15 19 15v21H0Z" fill="#fffdf5"/><path d="M38 0h24v21H38Z" fill="#96acbe"/>
          <path d="M18-15h29L65 1H36Z" fill="#3d6995"/><path d="M-3 2l22-18 20 18" fill="none" stroke="#244864" strokeWidth="3"/>
          <path d="M14 21V6h9V21m20-15h6v8h-6m9-8h6v8h-6" fill="#426586"/>
        </g>)}
        <ellipse cx="175" cy="119" rx="49" ry="6" fill="#739aaf"/>
        <path d="M153 47L144 117H206L197 47Z" fill={metal}/>
        <path d="M198 58l8 59m-12-59 8 59m-7-43h5m-4 7h5m-4 7h5m-4 7h5m-4 7h5m-4 7h5" stroke="#31536b" strokeWidth="1.5"/>
        <path d="M134 29v25q0 19 41 23t41-23V29Z" fill={blue}/>
        <path d="M134 42q38 17 82 0v7q-41 17-82 0" fill="#a0f1fb"/>
        <ellipse cx="175" cy="29" rx="41" ry="13" fill="#e9f6fd" stroke="#456989" strokeWidth="2"/>
        <path d="M134 29v9m12-18v8m29-12v9m29-5v8m12 1v9m-12-1v9m-29-4v10m-29-15v9" stroke="#42657e" strokeWidth="2"/>
        <ellipse cx="175" cy="24" rx="6" ry="3" fill="#5b7c98"/>
      </>}
    </svg>
  );
}
