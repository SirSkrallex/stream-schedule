import { useState, useRef, useEffect } from "react";

const DAYS_SHORT = ["SUN","MON","TUE","WED","THU","FRI","SAT"];
const DAYS_FULL  = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const CATEGORIES = ["Just Chatting","Valorant","Minecraft","IRL","Creative","Music","Gaming","Variety","Special Event","Other"];
const CATEGORY_ICONS = { "Just Chatting":"💬","Valorant":"🎯","Minecraft":"⛏️","IRL":"📍","Creative":"🎨","Music":"🎵","Gaming":"🎮","Variety":"✨","Special Event":"🌟","Other":"📺" };
const REACTION_EMOJIS = ["🔥","💜","👑","😂","🎮","💯","👏","🙌","🤩","❤️"];

// Special event glow color presets
const GLOW_PRESETS = [
  { label:"Purple",  color:"#9147ff" },
  { label:"Gold",    color:"#f59e0b" },
  { label:"Cyan",    color:"#06b6d4" },
  { label:"Pink",    color:"#ec4899" },
  { label:"Green",   color:"#10b981" },
  { label:"Red",     color:"#ef4444" },
  { label:"Orange",  color:"#f97316" },
  { label:"Blue",    color:"#3b82f6" },
];

const todayIdx = new Date().getDay();
const INITIAL_SCHEDULE = [
  { id:1, day:todayIdx,           title:"Friday Night Live", game:"Special Event", time:"19:00", duration:240, description:"The big one. Every Friday is an event. Don't miss it 🔥", color:[255,107,107], artwork:null, status:"confirmed" },
  { id:2, day:(todayIdx+2)%7,     title:"Monday Grind",      game:"Valorant",      time:"18:00", duration:180, description:"Ranked grind season. Come hang and watch the chaos unfold 💜", color:[145,71,255], artwork:null, status:"pending" },
  { id:3, day:(todayIdx+4)%7,     title:"Chill Wednesday",   game:"Just Chatting", time:"20:00", duration:120, description:"No agenda. Just vibes, great convos, and community.", color:[0,180,160], artwork:null, status:"cancelled" },
  { id:4, day:(todayIdx+6)%7,     title:"Saturday Variety",  game:"Variety",       time:"15:00", duration:180, description:"Anything goes on Saturdays. Could be anything!", color:[255,180,50], artwork:null, status:"pending" },
];

const INITIAL_SPECIAL_EVENTS = [
  {
    id:1001, title:"Charity Marathon 24hr Stream", date:"2026-06-15", time:"12:00",
    description:"24 hours of non-stop streaming for charity. Every sub and donation goes to the cause. This is going to be something special 💜",
    glowColor:"#9147ff", artwork:null, status:"confirmed", optIns:[],
    tags:["Charity","Marathon","Special"],
  },
  {
    id:1002, title:"1000 Subscriber Celebration", date:"2026-07-04", time:"20:00",
    description:"We hit 1k! Celebrating with giveaways, games, and the community that made it happen 🎉",
    glowColor:"#f59e0b", artwork:null, status:"confirmed", optIns:[],
    tags:["Milestone","Celebration","Giveaway"],
  },
];

const INITIAL_COMMENTS = {
  1: [
    { id:101, streamId:1, author:"xXPurpleRain", text:"Can't wait for this one!! 🎉", ts:Date.now()-3600000, reactions:{"🔥":["viewer_a","viewer_b"],"💜":["viewer_c"]} },
    { id:102, streamId:1, author:"GamerDave99",  text:"Friday nights are the best streams, always hype", ts:Date.now()-1800000, reactions:{"👑":["viewer_a"],"💯":["viewer_b","viewer_c"]} },
  ],
  2: [{ id:201, streamId:2, author:"ValFan", text:"LFG ranked grind 🎯🎯", ts:Date.now()-7200000, reactions:{"🔥":["viewer_a"]} }],
  3:[], 4:[],
};

// ── Helpers ────────────────────────────────────────────────────────
function formatTime(t) { const [h,m]=t.split(":").map(Number); return `${h%12||12}:${String(m).padStart(2,"0")} ${h>=12?"PM":"AM"}`; }
function formatDuration(m) { const h=Math.floor(m/60),mn=m%60; return h&&mn?`${h}h ${mn}m`:h?`${h}h`:`${mn}m`; }
function timeAgo(ts) {
  const s=Math.floor((Date.now()-ts)/1000);
  if(s<60) return "just now"; if(s<3600) return `${Math.floor(s/60)}m ago`;
  if(s<86400) return `${Math.floor(s/3600)}h ago`; return `${Math.floor(s/86400)}d ago`;
}
function getNext(day,time) {
  const now=new Date(),d=new Date(); let diff=day-now.getDay();
  if(diff<0||(diff===0&&time<=now.toTimeString().slice(0,5))) diff+=7;
  d.setDate(now.getDate()+diff); const [h,m]=time.split(":").map(Number); d.setHours(h,m,0,0); return d;
}
function daysUntil(day,time) {
  const now=new Date(),next=getNext(day,time);
  const a=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const b=new Date(next.getFullYear(),next.getMonth(),next.getDate());
  return Math.round((b-a)/86400000);
}
function daysUntilDate(dateStr) {
  const now=new Date(); const target=new Date(dateStr+"T00:00:00");
  const a=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const b=new Date(target.getFullYear(),target.getMonth(),target.getDate());
  return Math.round((b-a)/86400000);
}
function formatEventDate(dateStr,time) {
  const d=new Date(dateStr+"T00:00:00");
  return `${d.toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"})} · ${formatTime(time)}`;
}
function isStreamToday(s) { return streamIsToday(s); }
function isStreamLive(s) {
  if(!streamIsToday(s)||s.status==="cancelled") return false;
  const now=new Date(),[sh,sm]=s.time.split(":").map(Number),nm=now.getHours()*60+now.getMinutes();
  return nm>=sh*60+sm&&nm<sh*60+sm+s.duration;
}
function getEndTime(time,duration) {
  const [h,m]=time.split(":").map(Number),total=h*60+m+duration;
  return formatTime(`${String(Math.floor(total/60)%24).padStart(2,"0")}:${String(total%60).padStart(2,"0")}`);
}
function statusDotColor(s) { return s==="confirmed"?"#4ade80":s==="cancelled"?"#f87171":"#facc15"; }
function statusLabel(s)    { return s==="confirmed"?"Confirmed":s==="cancelled"?"Cancelled":"Pending"; }

// The authoritative "how many days until this stream" — uses the real calendar date
// when the stream was created with a specific date, otherwise falls back to next weekday.
function streamDaysUntil(s) {
  if(s.specificDate) return daysUntilDate(s.specificDate);
  return daysUntil(s.day, s.time);
}
// Is the stream happening today (by real date if available, else by weekday)
function streamIsToday(s) {
  if(s.specificDate) return daysUntilDate(s.specificDate) === 0;
  return s.day === new Date().getDay();
}
function hexToRgb(hex) {
  const r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16);
  return [r,g,b];
}
let _nextCommentId=900; function nextCommentId(){return ++_nextCommentId;}
let _nextEventId=2000; function nextEventId(){return ++_nextEventId;}

// ── AI artwork ─────────────────────────────────────────────────────
async function generateArtwork(prompt,title,game) {
  const fp=`You are an AI image generator for Twitch streams.\nStream: "${title}"\nGame: "${game}"\nPrompt: "${prompt}"\nRespond ONLY with JSON: {"svg":"<svg ...>...</svg>"}\nCreate stunning SVG (400x220 viewBox): dark atmospheric background, bold colours, dramatic lighting, gradients, glows, stream title as large text. High-end gaming event poster.`;
  const r=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:"claude-haiku-4-5-20251001",max_tokens:4000,messages:[{role:"user",content:fp}]})});
  const data=await r.json(),text=data.content?.map(c=>c.text||"").join("")||"";
  try{return JSON.parse(text.replace(/```json|```/g,"").trim()).svg;}
  catch{const m=text.match(/<svg[\s\S]*<\/svg>/);return m?m[0]:null;}
}

// ── Icons ──────────────────────────────────────────────────────────
const SparkleIcon = ()=><svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17l-6.2 4.3 2.4-7.4L2 9.4h7.6z"/></svg>;
const UploadIcon  = ()=><svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M9 16h6v-6h4l-7-7-7 7h4v6zm-4 2h14v2H5v-2z"/></svg>;
const TrashIcon   = ()=><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>;
const CheckIcon   = ()=><svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>;
const XIcon       = ()=><svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>;
const SendIcon    = ()=><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>;
const ChatIcon    = ()=><svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/></svg>;
const StarIcon    = ()=><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>;
const UsersIcon   = ()=><svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>;

// ── Comment Section ────────────────────────────────────────────────
function CommentSection({ streamId, comments, onAddComment, onToggleReaction, onDeleteComment, isStreamer, viewerId }) {
  const [text,setText]=useState("");
  const [nameInput,setNameInput]=useState("");
  const [showNamePrompt,setShowNamePrompt]=useState(false);
  const [pendingText,setPendingText]=useState("");
  const [showPicker,setShowPicker]=useState(null);
  const [expanded,setExpanded]=useState(false);
  const inputRef=useRef();
  const streamComments=comments[streamId]||[];
  const visible=expanded?streamComments:streamComments.slice(-3);
  const savedName=typeof window!=="undefined"?localStorage.getItem("streamViewer_name"):null;

  const submit=(name,txt)=>{
    if(!txt.trim())return;
    onAddComment(streamId,{id:nextCommentId(),streamId,author:name,text:txt.trim(),ts:Date.now(),reactions:{}});
    setText("");setPendingText("");setShowNamePrompt(false);
  };
  const handleSend=()=>{ if(!text.trim())return; if(!savedName){setPendingText(text);setShowNamePrompt(true);}else submit(savedName,text); };
  const handleNameConfirm=()=>{ if(!nameInput.trim())return; localStorage.setItem("streamViewer_name",nameInput.trim()); submit(nameInput.trim(),pendingText); setNameInput(""); };

  return (
    <div style={{ background:"rgba(0,0,0,0.7)", borderTop:"2px solid rgba(255,255,255,0.06)", backdropFilter:"blur(10px)", WebkitBackdropFilter:"blur(10px)" }}>
      <div style={{ padding:"12px 16px 10px",display:"flex",alignItems:"center",justifyContent:"space-between",borderBottom:"1px solid rgba(255,255,255,0.06)" }}>
        <div style={{ display:"flex",alignItems:"center",gap:"7px" }}>
          <ChatIcon/>
          <span style={{ fontSize:"12px",fontWeight:700,letterSpacing:"1px",textTransform:"uppercase",color:"rgba(191,148,255,0.7)" }}>Chat · {streamComments.length}</span>
        </div>
        {streamComments.length>3&&(
          <button onClick={()=>setExpanded(!expanded)} style={{ background:"none",border:"none",color:"rgba(255,255,255,0.35)",fontSize:"11px",fontWeight:700,cursor:"pointer",fontFamily:"Nunito,sans-serif" }}>
            {expanded?"Show less":`See all ${streamComments.length}`}
          </button>
        )}
      </div>
      {showNamePrompt&&(
        <div style={{ margin:"0 16px 12px",marginTop:"12px",background:"rgba(145,71,255,0.12)",border:"1px solid rgba(145,71,255,0.3)",borderRadius:"12px",padding:"12px 14px" }}>
          <p style={{ fontSize:"12px",color:"rgba(255,255,255,0.6)",marginBottom:"10px",fontWeight:600 }}>What should we call you? 👋</p>
          <div style={{ display:"flex",gap:"8px" }}>
            <input value={nameInput} onChange={e=>setNameInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&handleNameConfirm()} placeholder="Your name or handle…" autoFocus
              style={{ flex:1,background:"rgba(255,255,255,0.08)",border:"1px solid rgba(145,71,255,0.4)",borderRadius:"8px",color:"#fff",padding:"8px 12px",fontFamily:"Nunito,sans-serif",fontSize:"13px",outline:"none" }}/>
            <button onClick={handleNameConfirm} disabled={!nameInput.trim()} style={{ background:"#9147ff",border:"none",borderRadius:"8px",padding:"8px 14px",color:"#fff",fontFamily:"Nunito,sans-serif",fontSize:"12px",fontWeight:700,cursor:"pointer" }}>Let's go</button>
          </div>
        </div>
      )}
      {streamComments.length===0
        ? <div style={{ padding:"14px 16px",textAlign:"center",color:"rgba(255,255,255,0.2)",fontSize:"13px",fontWeight:500 }}>No comments yet — be the first! 💬</div>
        : <div style={{ padding:"0 12px" }}>{visible.map((c,ci)=>(
            <div key={c.id} style={{ padding:"10px 4px",borderBottom:ci<visible.length-1?"1px solid rgba(255,255,255,0.05)":"none",position:"relative" }}>
              <div style={{ display:"flex",alignItems:"baseline",gap:"8px",marginBottom:"4px" }}>
                <span style={{ fontSize:"12px",fontWeight:800,color:"#bf94ff" }}>{c.author}</span>
                <span style={{ fontSize:"10px",color:"rgba(255,255,255,0.25)",fontWeight:500 }}>{timeAgo(c.ts)}</span>
                {isStreamer&&<button onClick={()=>onDeleteComment(streamId,c.id)} style={{ marginLeft:"auto",background:"none",border:"none",color:"rgba(255,100,100,0.4)",cursor:"pointer",padding:"2px",display:"flex",alignItems:"center" }}><TrashIcon/></button>}
              </div>
              <p style={{ fontSize:"13px",color:"rgba(255,255,255,0.75)",lineHeight:1.45,marginBottom:"8px",fontWeight:500 }}>{c.text}</p>
              <div style={{ display:"flex",gap:"5px",flexWrap:"wrap",alignItems:"center" }}>
                {Object.entries(c.reactions).filter(([,ids])=>ids.length>0).map(([emoji,ids])=>(
                  <button key={emoji} onClick={()=>onToggleReaction(streamId,c.id,emoji,viewerId)} style={{ display:"flex",alignItems:"center",gap:"3px",padding:"3px 9px",borderRadius:"20px",border:"none",cursor:"pointer",fontFamily:"Nunito,sans-serif",fontSize:"12px",fontWeight:700,transition:"all 0.15s",background:ids.includes(viewerId)?"rgba(145,71,255,0.35)":"rgba(255,255,255,0.07)",color:ids.includes(viewerId)?"#bf94ff":"rgba(255,255,255,0.55)",outline:ids.includes(viewerId)?"1px solid rgba(145,71,255,0.5)":"none" }}>
                    <span>{emoji}</span><span>{ids.length}</span>
                  </button>
                ))}
                <div style={{ position:"relative" }}>
                  <button onClick={()=>setShowPicker(showPicker===c.id?null:c.id)} style={{ background:"rgba(255,255,255,0.06)",border:"1px solid rgba(255,255,255,0.1)",borderRadius:"20px",padding:"3px 9px",fontSize:"14px",cursor:"pointer",color:"rgba(255,255,255,0.4)",lineHeight:1 }}>+</button>
                  {showPicker===c.id&&(
                    <div onClick={e=>e.stopPropagation()} style={{ position:"absolute",bottom:"calc(100% + 6px)",left:0,zIndex:50,background:"#1e1e30",border:"1px solid rgba(255,255,255,0.15)",borderRadius:"14px",padding:"8px 10px",display:"flex",gap:"6px",flexWrap:"wrap",width:"180px",boxShadow:"0 8px 32px rgba(0,0,0,0.5)" }}>
                      {REACTION_EMOJIS.map(em=>(
                        <button key={em} onClick={()=>{onToggleReaction(streamId,c.id,em,viewerId);setShowPicker(null);}} style={{ background:"none",border:"none",fontSize:"20px",cursor:"pointer",padding:"3px",borderRadius:"6px",transition:"transform 0.1s" }} onMouseOver={e=>e.currentTarget.style.transform="scale(1.3)"} onMouseOut={e=>e.currentTarget.style.transform="scale(1)"}>{em}</button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}</div>
      }
      <div style={{ padding:"10px 12px 14px",display:"flex",gap:"8px",alignItems:"center" }}>
        <div style={{ width:"30px",height:"30px",borderRadius:"50%",background:"rgba(145,71,255,0.3)",border:"1px solid rgba(145,71,255,0.5)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:"13px",flexShrink:0 }}>
          {savedName?savedName[0].toUpperCase():"?"}
        </div>
        <div style={{ flex:1,display:"flex",background:"rgba(255,255,255,0.06)",border:"1px solid rgba(255,255,255,0.1)",borderRadius:"20px",overflow:"hidden",alignItems:"center" }}>
          <input ref={inputRef} value={text} onChange={e=>setText(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();handleSend();}}} placeholder={savedName?`Say something, ${savedName}…`:"Leave a comment…"}
            style={{ flex:1,background:"none",border:"none",color:"#fff",padding:"8px 14px",fontFamily:"Nunito,sans-serif",fontSize:"13px",outline:"none" }}/>
          <button onClick={handleSend} disabled={!text.trim()} style={{ background:"none",border:"none",color:text.trim()?"#9147ff":"rgba(255,255,255,0.2)",padding:"6px 12px 6px 6px",cursor:text.trim()?"pointer":"default",display:"flex",alignItems:"center",transition:"color 0.15s" }}><SendIcon/></button>
        </div>
      </div>
    </div>
  );
}

// ── Special Event Card (Steam tile style) ─────────────────────────
function SpecialEventCard({ event, isStreamer, viewerId, onEdit, onDelete, onStatusChange, onOptIn, onOpenDetail }) {
  const [r,g,b] = hexToRgb(event.glowColor);
  const du = daysUntilDate(event.date);
  const hasOptedIn = event.optIns.includes(viewerId);
  const isCancelled = event.status === "cancelled";
  const dateLabel = du === 0 ? "Today" : du === 1 ? "Tomorrow" : du < 0 ? "Past" : `In ${du}d`;

  return (
    <div
      onClick={()=>!isCancelled&&onOpenDetail(event)}
      style={{ position:"relative",borderRadius:"12px",overflow:"hidden",aspectRatio:"2/3",cursor:isCancelled?"default":"pointer",border:`1.5px solid rgba(${r},${g},${b},${isCancelled?0.12:0.45})`,boxShadow:isCancelled?"none":`0 0 20px rgba(${r},${g},${b},0.25),0 4px 20px rgba(0,0,0,0.5)`,transition:"all 0.18s",opacity:isCancelled?0.5:1,background:"#0a0a18" }}
      onMouseEnter={e=>{ if(isCancelled)return; e.currentTarget.style.transform="scale(1.04)"; e.currentTarget.style.boxShadow=`0 0 0 2.5px rgba(${r},${g},${b},0.8),0 0 40px rgba(${r},${g},${b},0.5),0 8px 30px rgba(0,0,0,0.6)`; e.currentTarget.style.borderColor=`rgba(${r},${g},${b},0.9)`; }}
      onMouseLeave={e=>{ e.currentTarget.style.transform="scale(1)"; e.currentTarget.style.boxShadow=`0 0 20px rgba(${r},${g},${b},0.25),0 4px 20px rgba(0,0,0,0.5)`; e.currentTarget.style.borderColor=`rgba(${r},${g},${b},0.45)`; }}
    >
      {event.artwork
        ? <img src={event.artwork.src} alt={event.title} style={{ position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover",display:"block" }}/>
        : <div style={{ position:"absolute",inset:0,background:`radial-gradient(ellipse 130% 70% at 50% 20%,rgba(${r},${g},${b},0.5) 0%,transparent 60%),radial-gradient(ellipse 70% 50% at 20% 90%,rgba(${Math.min(255,r+40)},${Math.round(g*0.3)},${Math.min(255,Math.round(b*1.3))},0.35) 0%,transparent 55%),linear-gradient(180deg,#0c0c1e 0%,#050510 100%)` }}>
            <div style={{ position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center" }}><div style={{ fontSize:"40px",opacity:0.35,filter:`drop-shadow(0 0 12px rgb(${r},${g},${b}))` }}>✨</div></div>
          </div>
      }
      <div style={{ position:"absolute",bottom:0,left:0,right:0,height:"70%",background:"linear-gradient(to top,rgba(0,0,0,0.95) 0%,rgba(0,0,0,0.7) 35%,transparent 100%)" }}/>
      {isCancelled&&<div style={{ position:"absolute",inset:0,background:"rgba(120,10,10,0.4)" }}/>}
      <div style={{ position:"absolute",top:"8px",right:"8px" }}>
        {isCancelled
          ? <span style={{ background:"rgba(220,38,38,0.9)",backdropFilter:"blur(6px)",borderRadius:"5px",padding:"2px 7px",fontSize:"8px",fontWeight:800,color:"#fff",letterSpacing:"1px",textTransform:"uppercase" }}>Cancelled</span>
          : <span style={{ background:"rgba(0,0,0,0.6)",backdropFilter:"blur(8px)",border:`1px solid rgba(${r},${g},${b},0.55)`,borderRadius:"5px",padding:"2px 7px",fontSize:"9px",fontWeight:700,color:`rgb(${r},${g},${b})` }}>{dateLabel}</span>
        }
      </div>
      {hasOptedIn&&!isCancelled&&<div style={{ position:"absolute",top:"8px",left:"8px",width:"20px",height:"20px",borderRadius:"50%",background:`rgba(${r},${g},${b},0.95)`,display:"flex",alignItems:"center",justifyContent:"center",boxShadow:`0 0 10px rgba(${r},${g},${b},0.7)` }}><svg width="10" height="10" viewBox="0 0 24 24" fill="white"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg></div>}
      <div style={{ position:"absolute",bottom:0,left:0,right:0,padding:"10px 10px 9px" }}>
        {event.tags?.length>0&&<div style={{ display:"flex",gap:"3px",flexWrap:"wrap",marginBottom:"4px" }}>{event.tags.slice(0,2).map(t=><span key={t} style={{ fontSize:"8px",fontWeight:800,padding:"1px 5px",borderRadius:"3px",background:`rgba(${r},${g},${b},0.35)`,color:`rgb(${r},${g},${b})`,letterSpacing:"0.5px",textTransform:"uppercase" }}>{t}</span>)}</div>}
        <div style={{ fontSize:"12px",fontWeight:800,lineHeight:1.25,textShadow:"0 1px 6px rgba(0,0,0,1)",color:"#fff",textDecoration:isCancelled?"line-through":"none",display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden" }}>{event.title}</div>
        <div style={{ fontSize:"9px",fontWeight:600,color:"rgba(255,255,255,0.45)",marginTop:"3px" }}>{formatEventDate(event.date,event.time)}</div>
        {event.optIns.length>0&&<div style={{ fontSize:"9px",fontWeight:700,color:`rgba(${r},${g},${b},0.85)`,marginTop:"2px",display:"flex",alignItems:"center",gap:"3px" }}><UsersIcon/>{event.optIns.length} going</div>}
      </div>
      {!isCancelled&&<div style={{ position:"absolute",top:0,left:0,right:0,height:"2px",background:`linear-gradient(90deg,transparent,rgba(${r},${g},${b},0.9),transparent)` }}/>}
    </div>
  );
}

// ── Event Detail Modal (lives at App root — no overflow clipping) ──
function EventDetailModal({ event, isStreamer, viewerId, onClose, onOptIn, onEdit, onDelete, onStatusChange }) {
  const [r,g,b] = hexToRgb(event.glowColor);
  const hasOptedIn = event.optIns.includes(viewerId);
  const isCancelled = event.status === "cancelled";
  return (
    <div style={{ position:"fixed",inset:0,background:"rgba(0,0,0,0.82)",backdropFilter:"blur(14px)",WebkitBackdropFilter:"blur(14px)",zIndex:9999,display:"flex",alignItems:"flex-end",justifyContent:"center",animation:"fadeIn 0.2s ease" }}
      onClick={onClose}>
      <div style={{ background:"#12121e",border:`1px solid rgba(${r},${g},${b},0.3)`,borderRadius:"22px 22px 0 0",width:"100%",maxWidth:"480px",maxHeight:"85vh",display:"flex",flexDirection:"column",animation:"slideUp 0.3s cubic-bezier(0.32,0.72,0,1)",boxShadow:`0 0 40px rgba(${r},${g},${b},0.25)` }}
        onClick={e=>e.stopPropagation()}>
        {/* Art header */}
        <div style={{ position:"relative",height:"180px",overflow:"hidden",borderRadius:"22px 22px 0 0",flexShrink:0 }}>
          {event.artwork
            ? <img src={event.artwork.src} alt="" style={{ width:"100%",height:"100%",objectFit:"cover" }}/>
            : <div style={{ width:"100%",height:"100%",background:`radial-gradient(ellipse 140% 100% at 50% 0%,rgba(${r},${g},${b},0.5) 0%,transparent 70%),#0c0c1e` }}/>
          }
          <div style={{ position:"absolute",inset:0,background:"linear-gradient(to bottom,transparent 30%,rgba(18,18,30,0.95) 100%)" }}/>
          {/* Close button — rendered above everything */}
          <button onClick={onClose} style={{ position:"absolute",top:"12px",right:"12px",zIndex:10,background:"rgba(0,0,0,0.7)",border:"1px solid rgba(255,255,255,0.3)",borderRadius:"50%",width:"34px",height:"34px",color:"#fff",cursor:"pointer",fontSize:"16px",display:"flex",alignItems:"center",justifyContent:"center",boxShadow:"0 2px 12px rgba(0,0,0,0.8)",flexShrink:0,fontFamily:"sans-serif" }}>✕</button>
          <div style={{ position:"absolute",top:0,left:0,right:0,height:"3px",background:`linear-gradient(90deg,transparent,rgba(${r},${g},${b},1),transparent)` }}/>
          <div style={{ position:"absolute",bottom:"14px",left:"16px",right:"56px" }}>
            {event.tags?.length>0&&<div style={{ display:"flex",gap:"5px",marginBottom:"6px",flexWrap:"wrap" }}>{event.tags.map(t=><span key={t} style={{ fontSize:"9px",fontWeight:800,padding:"2px 7px",borderRadius:"4px",background:`rgba(${r},${g},${b},0.3)`,color:`rgb(${r},${g},${b})`,letterSpacing:"0.5px",textTransform:"uppercase" }}>{t}</span>)}</div>}
            <div style={{ fontSize:"20px",fontWeight:800,letterSpacing:"-0.3px",textShadow:"0 2px 12px rgba(0,0,0,0.8)",color:"#fff" }}>{event.title}</div>
            <div style={{ fontSize:"12px",color:`rgba(${r},${g},${b},0.85)`,fontWeight:600,marginTop:"3px" }}>{formatEventDate(event.date,event.time)}</div>
          </div>
        </div>
        {/* Scrollable body */}
        <div style={{ padding:"16px 18px 32px",overflowY:"auto",flex:1 }}>
          <div style={{ display:"flex",alignItems:"center",gap:"10px",marginBottom:"14px" }}>
            <span style={{ display:"flex",alignItems:"center",gap:"5px",fontSize:"11px",fontWeight:700,padding:"4px 10px",borderRadius:"20px",background:`${statusDotColor(event.status)}22`,color:statusDotColor(event.status),border:`1px solid ${statusDotColor(event.status)}44` }}>
              <span style={{ width:"6px",height:"6px",borderRadius:"50%",background:statusDotColor(event.status),display:"inline-block" }}/>{statusLabel(event.status)}
            </span>
            {event.optIns.length>0&&<span style={{ fontSize:"11px",fontWeight:600,color:"rgba(255,255,255,0.35)",display:"flex",alignItems:"center",gap:"4px" }}><UsersIcon/>{event.optIns.length} going</span>}
          </div>
          <p style={{ fontSize:"14px",color:"rgba(255,255,255,0.6)",lineHeight:1.6,marginBottom:"18px" }}>{event.description}</p>
          {!isCancelled&&(
            <button onClick={()=>onOptIn(event.id,viewerId)} style={{ width:"100%",padding:"13px",borderRadius:"12px",border:"none",background:hasOptedIn?`rgba(${r},${g},${b},0.3)`:`rgba(${r},${g},${b},0.18)`,color:hasOptedIn?`rgb(${r},${g},${b})`:`rgba(${r},${g},${b},0.8)`,fontSize:"14px",fontWeight:800,cursor:"pointer",fontFamily:"Nunito,sans-serif",outline:hasOptedIn?`1.5px solid rgba(${r},${g},${b},0.55)`:"none",boxShadow:hasOptedIn?`0 0 16px rgba(${r},${g},${b},0.3)`:"none",transition:"all 0.15s",marginBottom:"12px",display:"flex",alignItems:"center",justifyContent:"center",gap:"7px" }}>
              {hasOptedIn?<><CheckIcon/> I'm In — See you there!</>:<>+ I'm Interested — Opt In</>}
            </button>
          )}
          {isStreamer&&(
            <div style={{ display:"flex",gap:"8px",flexWrap:"wrap",alignItems:"center",paddingTop:"12px",borderTop:"1px solid rgba(255,255,255,0.07)" }}>
              {event.status==="pending"&&<><button className="status-btn confirm" onClick={()=>onStatusChange(event.id,"confirmed")}><CheckIcon/> Confirm</button><button className="status-btn cancel-stream" onClick={()=>onStatusChange(event.id,"cancelled")}><XIcon/> Cancel</button></>}
              {event.status==="confirmed"&&<button className="status-btn cancel-stream" onClick={()=>onStatusChange(event.id,"cancelled")}><XIcon/> Cancel Event</button>}
              {event.status==="cancelled"&&<button className="status-btn confirm" onClick={()=>onStatusChange(event.id,"confirmed")}><CheckIcon/> Reinstate</button>}
              <div style={{ marginLeft:"auto",display:"flex",gap:"8px" }}>
                <button className="s-btn edit" onClick={()=>{onEdit(event);onClose();}}>Edit</button>
                <button className="s-btn del" onClick={()=>{onDelete(event.id);onClose();}}>Delete</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Special Event Form ─────────────────────────────────────────────
function SpecialEventForm({ initial, onSave, onCancel }) {
  const [form, setForm] = useState(initial || {
    title:"", date:"", time:"20:00", description:"",
    glowColor:"#9147ff", tags:"", artwork:null, status:"pending",
  });
  const [section, setSection] = useState("details");
  const [artTab, setArtTab] = useState("upload");
  const [prompt, setPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const fileRef = useRef();
  const set = (k,v) => setForm(f=>({...f,[k]:v}));

  const handleFile = e => {
    const f=e.target.files[0]; if(!f) return;
    const r=new FileReader(); r.onload=ev=>set("artwork",{type:"image",src:ev.target.result}); r.readAsDataURL(f);
  };
  const handleGenerate = async () => {
    if(!prompt.trim()) return; setGenerating(true);
    try {
      const svg=await generateArtwork(prompt,form.title||"Special Event","Special Event");
      if(svg){const src=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml"}));set("artwork",{type:"svg",src,svg});}
    } catch{}
    setGenerating(false);
  };

  // Today's date as min
  const today = new Date().toISOString().split("T")[0];

  return (
    <div className="sheet-overlay" onClick={onCancel}>
      <div className="sheet" onClick={e=>e.stopPropagation()}>
        <div className="sheet-handle"/>
        <h2 className="sheet-title">✨ {initial?"Edit Event":"New Special Event"}</h2>

        <div style={{ display:"flex",background:"rgba(255,255,255,0.05)",borderRadius:"12px",padding:"3px",border:"1px solid rgba(255,255,255,0.08)",marginBottom:"22px" }}>
          {[["details","Details"],["artwork","Artwork"]].map(([key,label])=>(
            <button key={key} onClick={()=>setSection(key)} style={{ flex:1,padding:"9px",borderRadius:"9px",border:"none",background:section===key?"rgba(145,71,255,0.35)":"transparent",color:section===key?"#bf94ff":"rgba(255,255,255,0.4)",fontSize:"13px",fontWeight:700,cursor:"pointer",fontFamily:"Nunito,sans-serif",transition:"all 0.15s",display:"flex",alignItems:"center",justifyContent:"center",gap:"6px" }}>
              {key==="artwork"&&form.artwork&&<span style={{ width:"7px",height:"7px",borderRadius:"50%",background:"#4ade80",display:"inline-block" }}/>}
              {label}
            </button>
          ))}
        </div>

        {section === "details" ? (
          <div style={{ display:"flex",flexDirection:"column",gap:"16px" }}>
            <div className="field"><label>Event Title</label><input value={form.title} onChange={e=>set("title",e.target.value)} placeholder="e.g. Charity Marathon, 1K Celebration…"/></div>
            <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:"12px" }}>
              <div className="field"><label>Date</label><input type="date" value={form.date} min={today} onChange={e=>set("date",e.target.value)}/></div>
              <div className="field"><label>Time</label><input type="time" value={form.time} onChange={e=>set("time",e.target.value)}/></div>
            </div>
            <div className="field"><label>Description</label><textarea value={form.description} onChange={e=>set("description",e.target.value)} placeholder="Tell viewers what makes this special…" rows={3}/></div>
            <div className="field"><label>Tags (comma separated)</label><input value={form.tags} onChange={e=>set("tags",e.target.value)} placeholder="Charity, Milestone, Giveaway…"/></div>

            {/* Glow color picker */}
            <div className="field">
              <label>Glow Color</label>
              <div style={{ display:"flex",gap:"8px",flexWrap:"wrap",padding:"4px 0" }}>
                {GLOW_PRESETS.map(p=>{
                  const selected = form.glowColor === p.color;
                  const [r,g,b]=hexToRgb(p.color);
                  return (
                    <button key={p.color} onClick={()=>set("glowColor",p.color)} style={{
                      padding:"6px 14px",borderRadius:"20px",border:`1px solid rgba(${r},${g},${b},${selected?0.7:0.3})`,
                      background:selected?`rgba(${r},${g},${b},0.25)`:`rgba(${r},${g},${b},0.08)`,
                      color:`rgb(${r},${g},${b})`,fontSize:"12px",fontWeight:700,cursor:"pointer",
                      fontFamily:"Nunito,sans-serif",transition:"all 0.15s",
                      boxShadow:selected?`0 0 10px rgba(${r},${g},${b},0.4)`:"none",
                      outline:selected?"none":"none",
                    }}>
                      {p.label}
                    </button>
                  );
                })}
              </div>
              {/* Live preview */}
              {form.glowColor && (
                <div style={{ marginTop:"8px",padding:"10px 14px",borderRadius:"12px",border:`1px solid rgba(${hexToRgb(form.glowColor).join(",")},0.4)`,background:`rgba(${hexToRgb(form.glowColor).join(",")},0.08)`,boxShadow:`0 0 16px rgba(${hexToRgb(form.glowColor).join(",")},0.2)`,fontSize:"12px",fontWeight:600,color:`rgb(${hexToRgb(form.glowColor).join(",")})`,display:"flex",alignItems:"center",gap:"7px" }}>
                  <span style={{ width:"8px",height:"8px",borderRadius:"50%",background:`rgb(${hexToRgb(form.glowColor).join(",")})`,boxShadow:`0 0 8px rgb(${hexToRgb(form.glowColor).join(",")})` }}/>
                  Preview — this is how the glow will look
                </div>
              )}
            </div>
          </div>
        ) : (
          // Artwork tab
          <div style={{ display:"flex",flexDirection:"column",gap:"12px" }}>
            {form.artwork ? (
              <div style={{ position:"relative",borderRadius:"14px",overflow:"hidden",aspectRatio:"16/9",background:"#0a0a18" }}>
                <img src={form.artwork.src} alt="" style={{ width:"100%",height:"100%",objectFit:"cover" }}/>
                <button onClick={()=>set("artwork",null)} style={{ position:"absolute",top:"8px",right:"8px",background:"rgba(0,0,0,0.7)",border:"1px solid rgba(255,255,255,0.2)",borderRadius:"8px",padding:"5px 8px",cursor:"pointer",color:"rgba(255,100,100,0.9)",display:"flex",alignItems:"center",gap:"4px",fontSize:"11px",fontWeight:700,fontFamily:"Nunito,sans-serif" }}><TrashIcon/> Remove</button>
              </div>
            ) : (
              <div style={{ borderRadius:"14px",border:"1px dashed rgba(255,255,255,0.15)",background:"rgba(255,255,255,0.03)",aspectRatio:"16/9",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:"8px",color:"rgba(255,255,255,0.25)" }}><span style={{ fontSize:"28px" }}>🖼️</span><span style={{ fontSize:"13px",fontWeight:600 }}>No artwork yet</span></div>
            )}
            <div style={{ display:"flex",background:"rgba(255,255,255,0.05)",borderRadius:"12px",padding:"3px",border:"1px solid rgba(255,255,255,0.08)" }}>
              {[["upload","Upload",<UploadIcon/>],["generate","AI Generate",<SparkleIcon/>]].map(([key,label,icon])=>(
                <button key={key} onClick={()=>setArtTab(key)} style={{ flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:"6px",padding:"8px",borderRadius:"9px",border:"none",background:artTab===key?"rgba(145,71,255,0.35)":"transparent",color:artTab===key?"#bf94ff":"rgba(255,255,255,0.4)",fontSize:"12px",fontWeight:700,cursor:"pointer",fontFamily:"Nunito,sans-serif",transition:"all 0.15s" }}>{icon}{label}</button>
              ))}
            </div>
            {artTab==="upload"&&(<div><input ref={fileRef} type="file" accept="image/*" onChange={handleFile} style={{ display:"none" }}/><button onClick={()=>fileRef.current.click()} style={{ width:"100%",padding:"12px",borderRadius:"12px",background:"rgba(255,255,255,0.06)",border:"1px solid rgba(255,255,255,0.12)",color:"rgba(255,255,255,0.7)",fontSize:"13px",fontWeight:700,cursor:"pointer",fontFamily:"Nunito,sans-serif",display:"flex",alignItems:"center",justifyContent:"center",gap:"8px" }}><UploadIcon/> Choose Image</button><p style={{ fontSize:"11px",color:"rgba(255,255,255,0.3)",marginTop:"8px",textAlign:"center" }}>PNG, JPG, GIF, WebP · 16:9 recommended</p></div>)}
            {artTab==="generate"&&(<div style={{ display:"flex",flexDirection:"column",gap:"10px" }}><textarea value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder={`Describe the vibe… "epic stadium concert lighting" or "cosmic galaxy celebration"`} rows={3} style={{ background:"rgba(255,255,255,0.07)",border:"1px solid rgba(255,255,255,0.1)",borderRadius:"12px",color:"#fff",padding:"11px 14px",fontFamily:"Nunito,sans-serif",fontSize:"13px",outline:"none",resize:"vertical",lineHeight:1.5 }}/><button onClick={handleGenerate} disabled={generating||!prompt.trim()} style={{ width:"100%",padding:"12px",borderRadius:"12px",background:generating?"rgba(145,71,255,0.2)":"rgba(145,71,255,0.35)",border:"1px solid rgba(145,71,255,0.5)",color:generating?"rgba(191,148,255,0.5)":"#bf94ff",fontSize:"13px",fontWeight:800,cursor:generating?"not-allowed":"pointer",fontFamily:"Nunito,sans-serif",display:"flex",alignItems:"center",justifyContent:"center",gap:"8px" }}>{generating?<><span style={{ animation:"spin 1s linear infinite",display:"inline-block" }}>✦</span> Generating…</>:<><SparkleIcon/> Generate Artwork</>}</button></div>)}
          </div>
        )}

        <div style={{ display:"flex",flexDirection:"column",gap:"10px",marginTop:"24px" }}>
          <button className="sheet-save" onClick={()=>form.title&&form.date&&onSave({...form,tags:form.tags?form.tags.split(",").map(t=>t.trim()).filter(Boolean):[]})} disabled={!form.title||!form.date}>Save Event</button>
          <button className="sheet-cancel" onClick={onCancel}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

// ── Weekly Day Strip ───────────────────────────────────────────────
function WeeklyDayStrip({ schedule, onDayClick }) {
  const today = new Date();
  const todayIdx = today.getDay();
  // Build a map of day-index → streams that actually fall on that day THIS week
  // A stream belongs to day i of this week only if its real date is within 0–6 days from today
  // and its day-of-week matches i.
  const streamsByDay = {};
  for(let i=0;i<7;i++) streamsByDay[i]=[];
  schedule.forEach(s=>{
    const du=streamDaysUntil(s);
    if(du>=0 && du<=6){
      // Which day-of-week slot does it land on?
      const slot=(todayIdx+du)%7;
      streamsByDay[slot].push(s);
    }
  });
  return (
    <div style={{ display:"grid",gridTemplateColumns:"repeat(7,1fr)" }}>
      {DAYS_SHORT.map((d,i)=>{
        const streams=streamsByDay[i]||[], isToday=i===todayIdx, hasStreams=streams.length>0;
        return (
          <div key={i} onClick={()=>hasStreams&&onDayClick(streams[0].id,i)}
            style={{ display:"flex",flexDirection:"column",alignItems:"center",gap:"7px",padding:"10px 6px",borderRadius:"16px",background:isToday?"rgba(255,255,255,0.12)":"transparent",position:"relative",cursor:hasStreams?"pointer":"default",transition:"background 0.15s,transform 0.1s" }}
            onMouseEnter={e=>{if(hasStreams){e.currentTarget.style.background=isToday?"rgba(255,255,255,0.18)":"rgba(255,255,255,0.07)";e.currentTarget.style.transform="scale(1.04)";}}}
            onMouseLeave={e=>{e.currentTarget.style.background=isToday?"rgba(255,255,255,0.12)":"transparent";e.currentTarget.style.transform="scale(1)";}}>
            <span style={{ fontSize:"11px",fontWeight:700,letterSpacing:"0.8px",color:isToday?"#fff":"rgba(255,255,255,0.45)" }}>{d}</span>
            <div style={{ display:"flex",flexDirection:"column",alignItems:"center",gap:"3px",minHeight:"28px",justifyContent:"center" }}>
              {streams.length===0?<span style={{ fontSize:"18px",opacity:0.18 }}>·</span>:streams.slice(0,3).map(s=><span key={s.id} style={{ width:"9px",height:"9px",borderRadius:"50%",display:"block",background:statusDotColor(s.status),boxShadow:`0 0 6px 1px ${statusDotColor(s.status)}88` }}/>)}
            </div>
            <span style={{ fontSize:"11px",fontWeight:800,color:isToday?"#fff":"rgba(255,255,255,0.45)",minHeight:"14px" }}>{streams.length>0?streams.length:""}</span>
            {isToday&&<span style={{ width:"4px",height:"4px",borderRadius:"50%",background:"#fff",position:"absolute",bottom:"4px" }}/>}
            {hasStreams&&<span style={{ position:"absolute",bottom:"5px",right:"5px",fontSize:"8px",color:"rgba(255,255,255,0.2)" }}>↓</span>}
          </div>
        );
      })}
    </div>
  );
}

// ── Today Hero ─────────────────────────────────────────────────────
function TodayHero({ stream, isStreamer, onEdit, onDelete, onStatusChange, comments, onAddComment, onToggleReaction, onDeleteComment, viewerId }) {
  const [r,g,b]=stream.color;
  const du=streamDaysUntil(stream);
  const isLive=isStreamLive(stream),isToday=isStreamToday(stream),isCancelled=stream.status==="cancelled";
  const statusWord=isCancelled?"Cancelled":isLive?"LIVE":isToday?"Today":`${du}d`;
  const endTime=getEndTime(stream.time,stream.duration);

  return (
    <div style={{ position:"relative",minHeight:"460px",display:"flex",flexDirection:"column",overflow:"hidden" }}>
      {stream.artwork?(
        <>
          <img src={stream.artwork.src} alt="" style={{ position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover",objectPosition:"center" }}/>
          <div style={{ position:"absolute",inset:0,background:isCancelled?"linear-gradient(to bottom,rgba(80,0,0,0.55) 0%,rgba(20,0,0,0.82) 60%,rgba(0,0,0,0.95) 100%)":"linear-gradient(to bottom,rgba(0,0,0,0.2) 0%,rgba(0,0,0,0.45) 50%,rgba(0,0,0,0.88) 100%)" }}/>
          {isCancelled&&<div style={{ position:"absolute",inset:0,background:"rgba(180,20,20,0.22)",mixBlendMode:"multiply" }}/>}
        </>
      ):(
        <div style={{ position:"absolute",inset:0,background:isCancelled?`radial-gradient(ellipse 100% 70% at 30% 20%,rgba(180,30,30,0.6) 0%,transparent 60%),linear-gradient(160deg,#1a0505 0%,#060610 100%)`:`radial-gradient(ellipse 100% 70% at 30% 20%,rgba(${r},${g},${b},0.55) 0%,transparent 60%),radial-gradient(ellipse 80% 60% at 80% 70%,rgba(${Math.round(r*0.5)},${Math.round(g*0.4)},${Math.min(255,Math.round(b*1.2))},0.4) 0%,transparent 55%),linear-gradient(160deg,#0a0e24 0%,#060610 100%)` }}/>
      )}
      <div style={{ position:"absolute",inset:0,opacity:0.035,backgroundImage:`url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,backgroundSize:"150px" }}/>
      {isLive&&<div style={{ position:"absolute",top:"20px",right:"20px",zIndex:2,display:"flex",alignItems:"center",gap:"6px",background:"rgba(220,38,38,0.9)",borderRadius:"20px",padding:"5px 12px",backdropFilter:"blur(8px)" }}><div style={{ width:"7px",height:"7px",borderRadius:"50%",background:"#fff",animation:"pulse 1.2s ease infinite" }}/><span style={{ fontSize:"11px",fontWeight:800,color:"#fff",letterSpacing:"1px" }}>LIVE NOW</span></div>}
      {isCancelled&&<div style={{ position:"absolute",top:"20px",left:"50%",transform:"translateX(-50%)",zIndex:2,background:"rgba(220,38,38,0.85)",borderRadius:"20px",padding:"5px 16px",backdropFilter:"blur(8px)" }}><span style={{ fontSize:"12px",fontWeight:800,color:"#fff",letterSpacing:"1.5px",textTransform:"uppercase" }}>Stream Cancelled</span></div>}
      <div style={{ position:"relative",zIndex:1,flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"70px 24px 20px",textAlign:"center" }}>
        <div style={{ fontSize:"13px",fontWeight:700,letterSpacing:"2px",textTransform:"uppercase",color:isCancelled?"rgba(255,160,160,0.7)":"rgba(255,255,255,0.6)",marginBottom:"6px" }}>{CATEGORY_ICONS[stream.game]} {stream.game}</div>
        <div style={{ fontSize:"clamp(30px,7vw,50px)",fontWeight:800,letterSpacing:"-1px",lineHeight:1.05,marginBottom:"8px",textShadow:"0 2px 20px rgba(0,0,0,0.6)",textDecoration:isCancelled?"line-through":"none",opacity:isCancelled?0.7:1 }}>{stream.title}</div>
        <div style={{ fontSize:"clamp(64px,16vw,88px)",fontWeight:200,letterSpacing:"-3px",lineHeight:1,marginBottom:"4px",color:isCancelled?"#f87171":"#fff" }}>{statusWord}</div>
        <div style={{ fontSize:"19px",fontWeight:400,color:isCancelled?"rgba(255,150,150,0.7)":"rgba(255,255,255,0.85)",marginBottom:"5px" }}>{isCancelled?"This stream has been cancelled":isLive?"Streaming now":isToday?"Streaming today":`Streaming ${DAYS_FULL[stream.day]}`}</div>
        <div style={{ fontSize:"15px",color:isCancelled?"rgba(255,130,130,0.55)":"rgba(255,255,255,0.6)",textDecoration:isCancelled?"line-through":"none" }}>Start: {formatTime(stream.time)} · End: {endTime}</div>
        <div style={{ marginTop:"12px",display:"flex",alignItems:"center",gap:"6px",flexWrap:"wrap",justifyContent:"center" }}>
          <div style={{ display:"flex",alignItems:"center",gap:"6px",background:"rgba(0,0,0,0.3)",backdropFilter:"blur(8px)",borderRadius:"20px",padding:"5px 14px",border:`1px solid ${statusDotColor(stream.status)}44` }}>
            <span style={{ width:"8px",height:"8px",borderRadius:"50%",background:statusDotColor(stream.status),display:"block",boxShadow:`0 0 6px ${statusDotColor(stream.status)}` }}/>
            <span style={{ fontSize:"12px",fontWeight:700,color:statusDotColor(stream.status),letterSpacing:"0.5px" }}>{statusLabel(stream.status)}</span>
          </div>
          {stream.gameName&&<div style={{ display:"flex",alignItems:"center",gap:"6px",background:"rgba(0,0,0,0.3)",backdropFilter:"blur(8px)",borderRadius:"20px",padding:"5px 14px",border:"1px solid rgba(255,255,255,0.12)" }}>
            <span style={{ fontSize:"12px",fontWeight:700,color:"rgba(255,255,255,0.8)" }}>🎮 {stream.gameName}</span>
          </div>}
          {stream.viewersWelcome&&<div style={{ display:"flex",alignItems:"center",gap:"6px",background:"rgba(0,212,140,0.12)",backdropFilter:"blur(8px)",borderRadius:"20px",padding:"5px 14px",border:"1px solid rgba(0,212,140,0.3)" }}>
            <span style={{ fontSize:"12px",fontWeight:700,color:"#00d48c" }}>👥 Viewers Welcome</span>
          </div>}
        </div>
      </div>
      <div style={{ position:"relative",zIndex:1,margin:"0 16px 16px" }}>
        <div style={{ background:"rgba(0,0,0,0.35)",backdropFilter:"blur(30px)",WebkitBackdropFilter:"blur(30px)",border:"1px solid rgba(255,255,255,0.15)",borderRadius:"18px",overflow:"hidden" }}>
          <div style={{ padding:"12px 16px 10px",fontSize:"13px",fontWeight:500,color:isCancelled?"rgba(255,180,180,0.6)":"rgba(255,255,255,0.75)",borderBottom:"1px solid rgba(255,255,255,0.08)",lineHeight:1.4 }}>{stream.description}</div>
          {isStreamer&&(
            <div style={{ padding:"10px 14px 14px",borderTop:"1px solid rgba(255,255,255,0.07)",display:"flex",gap:"8px",flexWrap:"wrap",alignItems:"center" }}>
              {stream.status!=="confirmed"&&stream.status!=="cancelled"&&<button className="status-btn confirm" onClick={()=>onStatusChange(stream.id,"confirmed")}><CheckIcon/> Confirm</button>}
              {stream.status!=="cancelled"&&<button className="status-btn cancel-stream" onClick={()=>onStatusChange(stream.id,"cancelled")}><XIcon/> Cancel</button>}
              {stream.status==="cancelled"&&<button className="status-btn confirm" onClick={()=>onStatusChange(stream.id,"confirmed")}><CheckIcon/> Reinstate</button>}
              <div style={{ marginLeft:"auto",display:"flex",gap:"8px" }}>
                <button className="s-btn edit" onClick={()=>onEdit(stream)}>Edit</button>
                <button className="s-btn del" onClick={()=>onDelete(stream.id)}>Delete</button>
              </div>
            </div>
          )}
          <CommentSection streamId={stream.id} comments={comments} onAddComment={onAddComment} onToggleReaction={onToggleReaction} onDeleteComment={onDeleteComment} isStreamer={isStreamer} viewerId={viewerId}/>
        </div>
      </div>
    </div>
  );
}

// ── Stream Row ─────────────────────────────────────────────────────
function StreamRow({ stream, isStreamer, onEdit, onDelete, onStatusChange, comments, onAddComment, onToggleReaction, onDeleteComment, viewerId, forceOpen, onForceOpenDone, rowRef }) {
  const [open,setOpen]=useState(false);
  useEffect(()=>{ if(forceOpen){setOpen(true);onForceOpenDone?.();} },[forceOpen]);
  const du=streamDaysUntil(stream);
  const label=du===0?"Today":du===1?"Tomorrow":stream.specificDate
    ? new Date(stream.specificDate+"T12:00:00").toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"})
    : DAYS_FULL[stream.day];
  const [r,g,b]=stream.color,accent=`rgb(${r},${g},${b})`,accentSoft=`rgba(${r},${g},${b},0.18)`;
  const isCancelled=stream.status==="cancelled",dotColor=statusDotColor(stream.status);
  const commentCount=(comments[stream.id]||[]).length;

  return (
    <div ref={rowRef} onClick={()=>setOpen(!open)} style={{ borderBottom:"1px solid rgba(255,255,255,0.18)",cursor:"pointer",background:open?(isCancelled?"rgba(180,30,30,0.08)":"rgba(255,255,255,0.06)"):"transparent",transition:"background 0.15s",opacity:isCancelled?0.72:1,position:"relative" }}>
      {isCancelled&&<div style={{ position:"absolute",left:0,top:0,bottom:0,width:"3px",background:"#f87171",borderRadius:"2px 0 0 2px" }}/>}
      <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",padding:"14px 18px",paddingLeft:isCancelled?"22px":"18px" }}>
        <div style={{ display:"flex",alignItems:"center",gap:"12px",minWidth:0 }}>
          {stream.artwork?<div style={{ width:"42px",height:"42px",borderRadius:"10px",overflow:"hidden",flexShrink:0,border:`1px solid rgba(${r},${g},${b},0.3)`,opacity:isCancelled?0.5:1 }}><img src={stream.artwork.src} alt="" style={{ width:"100%",height:"100%",objectFit:"cover" }}/></div>:<span style={{ fontSize:"22px",flexShrink:0,lineHeight:1,width:"42px",textAlign:"center",opacity:isCancelled?0.5:1 }}>{CATEGORY_ICONS[stream.game]||"📺"}</span>}
          <div style={{ display:"flex",flexDirection:"column",minWidth:0 }}>
            <div style={{ display:"flex",alignItems:"center",gap:"6px",marginBottom:"2px" }}>
              <span style={{ fontSize:"11px",fontWeight:700,letterSpacing:"0.8px",textTransform:"uppercase",color:isCancelled?"rgba(255,130,130,0.6)":"rgba(255,255,255,0.4)" }}>{label}</span>
              <span style={{ width:"6px",height:"6px",borderRadius:"50%",background:dotColor,display:"inline-block",boxShadow:`0 0 4px ${dotColor}88`,flexShrink:0 }}/>
            </div>
            <span style={{ fontSize:"15px",fontWeight:600,color:isCancelled?"rgba(255,160,160,0.7)":"#fff",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",textDecoration:isCancelled?"line-through":"none" }}>{stream.title}</span>
            <div style={{ display:"flex",alignItems:"center",gap:"5px",marginTop:"2px",flexWrap:"wrap" }}>
              {stream.gameName&&<span style={{ fontSize:"10px",fontWeight:600,color:"rgba(255,255,255,0.35)" }}>🎮 {stream.gameName}</span>}
              {stream.viewersWelcome&&<span style={{ fontSize:"10px",fontWeight:700,color:"#00d48c",display:"flex",alignItems:"center",gap:"2px" }}>👥 Viewers Welcome</span>}
            </div>
          </div>
        </div>
        <div style={{ display:"flex",alignItems:"center",gap:"8px",flexShrink:0,marginLeft:"12px" }}>
          {commentCount>0&&<span style={{ fontSize:"11px",fontWeight:700,color:"rgba(255,255,255,0.3)",display:"flex",alignItems:"center",gap:"3px" }}><ChatIcon/>{commentCount}</span>}
          <span style={{ fontSize:"13px",fontWeight:500,color:isCancelled?"rgba(255,130,130,0.5)":"rgba(255,255,255,0.5)" }}>{formatTime(stream.time)}</span>
          <svg style={{ color:"rgba(255,255,255,0.3)",transform:open?"rotate(180deg)":"none",transition:"transform 0.25s ease",flexShrink:0 }} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M6 9l6 6 6-6"/></svg>
        </div>
      </div>
      {open&&(
        <div onClick={e=>e.stopPropagation()} style={{ animation:"fadeDown 0.2s ease" }}>
          {stream.artwork&&<div style={{ margin:"0 18px 14px",borderRadius:"14px",overflow:"hidden",aspectRatio:"16/9",background:"#0a0a18",border:`1px solid rgba(${r},${g},${b},0.25)`,opacity:isCancelled?0.5:1,position:"relative" }}><img src={stream.artwork.src} alt="" style={{ width:"100%",height:"100%",objectFit:"cover" }}/>{isCancelled&&<div style={{ position:"absolute",inset:0,background:"rgba(180,20,20,0.35)" }}/>}</div>}
          <div style={{ padding:"0 18px 14px" }}>
            <div style={{ display:"flex",gap:"7px",flexWrap:"wrap",marginBottom:"10px",alignItems:"center" }}>
              <span style={{ fontSize:"11px",fontWeight:700,padding:"4px 10px",borderRadius:"20px",background:isCancelled?"rgba(255,80,80,0.15)":accentSoft,color:isCancelled?"#f87171":accent }}>{stream.game}</span>
              {stream.gameName&&<span style={{ fontSize:"11px",fontWeight:700,padding:"4px 10px",borderRadius:"20px",background:"rgba(255,255,255,0.08)",color:"rgba(255,255,255,0.7)" }}>🎮 {stream.gameName}</span>}
              <span style={{ fontSize:"11px",fontWeight:700,padding:"4px 10px",borderRadius:"20px",background:"rgba(255,255,255,0.08)",color:"rgba(255,255,255,0.5)" }}>{formatDuration(stream.duration)}</span>
              <span style={{ fontSize:"11px",fontWeight:700,padding:"4px 10px",borderRadius:"20px",background:`${dotColor}22`,color:dotColor,display:"flex",alignItems:"center",gap:"4px" }}><span style={{ width:"6px",height:"6px",borderRadius:"50%",background:dotColor,display:"inline-block" }}/>{statusLabel(stream.status)}</span>
              {stream.viewersWelcome&&<span style={{ fontSize:"11px",fontWeight:700,padding:"4px 10px",borderRadius:"20px",background:"rgba(0,212,140,0.12)",color:"#00d48c",border:"1px solid rgba(0,212,140,0.25)",display:"flex",alignItems:"center",gap:"4px" }}>👥 Viewers Welcome</span>}
            </div>
            <p style={{ fontSize:"13px",color:isCancelled?"rgba(255,180,180,0.5)":"rgba(255,255,255,0.5)",lineHeight:1.55,marginBottom:"12px" }}>{stream.description}</p>
            {isStreamer&&(
              <div style={{ display:"flex",gap:"8px",flexWrap:"wrap",alignItems:"center",marginBottom:"12px" }}>
                {stream.status==="pending"&&<><button className="status-btn confirm" onClick={e=>{e.stopPropagation();onStatusChange(stream.id,"confirmed");}}><CheckIcon/> Confirm</button><button className="status-btn cancel-stream" onClick={e=>{e.stopPropagation();onStatusChange(stream.id,"cancelled");}}><XIcon/> Cancel</button></>}
                {stream.status==="confirmed"&&<button className="status-btn cancel-stream" onClick={e=>{e.stopPropagation();onStatusChange(stream.id,"cancelled");}}><XIcon/> Cancel Stream</button>}
                {stream.status==="cancelled"&&<button className="status-btn confirm" onClick={e=>{e.stopPropagation();onStatusChange(stream.id,"confirmed");}}><CheckIcon/> Reinstate</button>}
                <div style={{ marginLeft:"auto",display:"flex",gap:"8px" }}>
                  <button className="s-btn edit" onClick={e=>{e.stopPropagation();onEdit(stream);}}>Edit</button>
                  <button className="s-btn del" onClick={e=>{e.stopPropagation();onDelete(stream.id);}}>Delete</button>
                </div>
              </div>
            )}
          </div>
          <CommentSection streamId={stream.id} comments={comments} onAddComment={onAddComment} onToggleReaction={onToggleReaction} onDeleteComment={onDeleteComment} isStreamer={isStreamer} viewerId={viewerId}/>
        </div>
      )}
    </div>
  );
}

// ── ArtworkPanel + StreamForm ──────────────────────────────────────
function ArtworkPanel({ form, setForm }) {
  const [tab,setTab]=useState("upload"),[prompt,setPrompt]=useState(""),[generating,setGenerating]=useState(false),[genError,setGenError]=useState("");
  const fileRef=useRef();
  const handleFile=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=ev=>setForm(f=>({...f,artwork:{type:"image",src:ev.target.result}}));r.readAsDataURL(f);};
  const handleGenerate=async()=>{if(!prompt.trim())return;setGenerating(true);setGenError("");try{const svg=await generateArtwork(prompt,form.title||"Stream",form.game);if(svg){const src=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml"}));setForm(f=>({...f,artwork:{type:"svg",src,svg}}))}else setGenError("Try a different prompt.");}catch{setGenError("Generation failed.")}setGenerating(false);};
  return (
    <div style={{ display:"flex",flexDirection:"column",gap:"12px" }}>
      {form.artwork?(<div style={{ position:"relative",borderRadius:"14px",overflow:"hidden",aspectRatio:"16/9",background:"#0a0a18" }}><img src={form.artwork.src} alt="" style={{ width:"100%",height:"100%",objectFit:"cover" }}/><button onClick={()=>setForm(f=>({...f,artwork:null}))} style={{ position:"absolute",top:"8px",right:"8px",background:"rgba(0,0,0,0.7)",border:"1px solid rgba(255,255,255,0.2)",borderRadius:"8px",padding:"5px 8px",cursor:"pointer",color:"rgba(255,100,100,0.9)",display:"flex",alignItems:"center",gap:"4px",fontSize:"11px",fontWeight:700,fontFamily:"Nunito,sans-serif" }}><TrashIcon/> Remove</button></div>):(<div style={{ borderRadius:"14px",border:"1px dashed rgba(255,255,255,0.15)",background:"rgba(255,255,255,0.03)",aspectRatio:"16/9",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:"8px",color:"rgba(255,255,255,0.25)" }}><span style={{ fontSize:"28px" }}>🖼️</span><span style={{ fontSize:"13px",fontWeight:600 }}>No artwork yet</span></div>)}
      <div style={{ display:"flex",background:"rgba(255,255,255,0.05)",borderRadius:"12px",padding:"3px",border:"1px solid rgba(255,255,255,0.08)" }}>{[["upload","Upload",<UploadIcon/>],["generate","AI Generate",<SparkleIcon/>]].map(([key,label,icon])=>(<button key={key} onClick={()=>setTab(key)} style={{ flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:"6px",padding:"8px",borderRadius:"9px",border:"none",background:tab===key?"rgba(145,71,255,0.35)":"transparent",color:tab===key?"#bf94ff":"rgba(255,255,255,0.4)",fontSize:"12px",fontWeight:700,cursor:"pointer",fontFamily:"Nunito,sans-serif",transition:"all 0.15s" }}>{icon}{label}</button>))}</div>
      {tab==="upload"&&(<div><input ref={fileRef} type="file" accept="image/*" onChange={handleFile} style={{ display:"none" }}/><button onClick={()=>fileRef.current.click()} style={{ width:"100%",padding:"12px",borderRadius:"12px",background:"rgba(255,255,255,0.06)",border:"1px solid rgba(255,255,255,0.12)",color:"rgba(255,255,255,0.7)",fontSize:"13px",fontWeight:700,cursor:"pointer",fontFamily:"Nunito,sans-serif",display:"flex",alignItems:"center",justifyContent:"center",gap:"8px" }}><UploadIcon/> Choose Image</button><p style={{ fontSize:"11px",color:"rgba(255,255,255,0.3)",marginTop:"8px",textAlign:"center" }}>PNG, JPG, GIF, WebP · 16:9 recommended</p></div>)}
      {tab==="generate"&&(<div style={{ display:"flex",flexDirection:"column",gap:"10px" }}><textarea value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder={`Describe the vibe…`} rows={3} style={{ background:"rgba(255,255,255,0.07)",border:"1px solid rgba(255,255,255,0.1)",borderRadius:"12px",color:"#fff",padding:"11px 14px",fontFamily:"Nunito,sans-serif",fontSize:"13px",outline:"none",resize:"vertical",lineHeight:1.5 }}/>{genError&&<p style={{ fontSize:"12px",color:"#ff8080",margin:0 }}>{genError}</p>}<button onClick={handleGenerate} disabled={generating||!prompt.trim()} style={{ width:"100%",padding:"12px",borderRadius:"12px",background:generating?"rgba(145,71,255,0.2)":"rgba(145,71,255,0.35)",border:"1px solid rgba(145,71,255,0.5)",color:generating?"rgba(191,148,255,0.5)":"#bf94ff",fontSize:"13px",fontWeight:800,cursor:generating?"not-allowed":"pointer",fontFamily:"Nunito,sans-serif",display:"flex",alignItems:"center",justifyContent:"center",gap:"8px" }}>{generating?<><span style={{ animation:"spin 1s linear infinite",display:"inline-block" }}>✦</span> Generating…</>:<><SparkleIcon/> Generate Artwork</>}</button></div>)}
    </div>
  );
}

function StreamForm({ initial, onSave, onCancel }) {
  // scheduleType: "single" (specific date) | "recurring" (day-of-week checkboxes)
  const [form,setForm]=useState(initial ? {
    ...initial,
    scheduleType: initial.specificDate ? "single" : "single",
    specificDate: initial.specificDate || new Date().toISOString().split("T")[0],
    days: initial.days || [],
    gameName: initial.gameName || "",
    viewersWelcome: initial.viewersWelcome || false,
  } : {
    scheduleType:"single",
    specificDate: new Date().toISOString().split("T")[0],
    days:[],
    day:new Date().getDay(),
    title:"",game:"Gaming",gameName:"",time:"18:00",duration:120,description:"",
    color:[145,71,255],artwork:null,status:"pending",
    isSpecialEvent:false,glowColor:"#9147ff",tags:"",optIns:[],
    viewersWelcome:false,
  });
  const [section,setSection]=useState("details");
  const set=(k,v)=>setForm(f=>({...f,[k]:v}));
  const COLORS=[[145,71,255],[0,180,160],[255,107,107],[255,180,50],[107,203,119],[77,150,255],[255,146,43]];
  const today=new Date().toISOString().split("T")[0];

  const toggleDay=d=>set("days",form.days.includes(d)?form.days.filter(x=>x!==d):[...form.days,d]);

  const canSave=form.title&&(
    form.scheduleType==="single" ? form.specificDate :
    form.days.length>0
  );

  return (
    <div className="sheet-overlay" onClick={onCancel}>
      <div className="sheet" onClick={e=>e.stopPropagation()}>
        <div className="sheet-handle"/>
        <h2 className="sheet-title">{initial?"Edit Stream":"New Stream"}</h2>
        <div style={{ display:"flex",background:"rgba(255,255,255,0.05)",borderRadius:"12px",padding:"3px",border:"1px solid rgba(255,255,255,0.08)",marginBottom:"22px" }}>
          {[["details","Details"],["artwork","Artwork"]].map(([key,label])=>(<button key={key} onClick={()=>setSection(key)} style={{ flex:1,padding:"9px",borderRadius:"9px",border:"none",background:section===key?"rgba(145,71,255,0.35)":"transparent",color:section===key?"#bf94ff":"rgba(255,255,255,0.4)",fontSize:"13px",fontWeight:700,cursor:"pointer",fontFamily:"Nunito,sans-serif",transition:"all 0.15s",display:"flex",alignItems:"center",justifyContent:"center",gap:"6px" }}>{key==="artwork"&&form.artwork&&<span style={{ width:"7px",height:"7px",borderRadius:"50%",background:"#4ade80",display:"inline-block" }}/>}{label}</button>))}
        </div>

        {section==="details"?(
          <div style={{ display:"flex",flexDirection:"column",gap:"16px" }}>
            <div className="field"><label>Title</label><input value={form.title} onChange={e=>set("title",e.target.value)} placeholder="What are you streaming?"/></div>

            {/* ── Schedule Type toggle ── */}
            <div className="field">
              <label>Schedule</label>
              <div style={{ display:"flex",background:"rgba(255,255,255,0.05)",borderRadius:"10px",padding:"3px",border:"1px solid rgba(255,255,255,0.08)" }}>
                {[["single","📅 Specific Date"],["recurring","🔁 Recurring Days"]].map(([key,label])=>(
                  <button key={key} onClick={()=>set("scheduleType",key)} style={{ flex:1,padding:"8px 6px",borderRadius:"7px",border:"none",background:form.scheduleType===key?"rgba(145,71,255,0.35)":"transparent",color:form.scheduleType===key?"#bf94ff":"rgba(255,255,255,0.4)",fontSize:"12px",fontWeight:700,cursor:"pointer",fontFamily:"Nunito,sans-serif",transition:"all 0.15s",whiteSpace:"nowrap" }}>{label}</button>
                ))}
              </div>
            </div>

            {/* Single date picker */}
            {form.scheduleType==="single"&&(
              <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:"12px" }}>
                <div className="field"><label>Date</label><input type="date" value={form.specificDate} min={today} onChange={e=>set("specificDate",e.target.value)}/></div>
                <div className="field"><label>Time</label><input type="time" value={form.time} onChange={e=>set("time",e.target.value)}/></div>
              </div>
            )}

            {/* Recurring day-of-week checkboxes */}
            {form.scheduleType==="recurring"&&(
              <div style={{ display:"flex",flexDirection:"column",gap:"10px" }}>
                <div className="field">
                  <label>Days of the Week</label>
                  <div style={{ display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:"6px",marginTop:"4px" }}>
                    {DAYS_SHORT.map((d,i)=>{
                      const checked=form.days.includes(i);
                      return (
                        <div key={i} onClick={()=>toggleDay(i)} style={{
                          display:"flex",flexDirection:"column",alignItems:"center",gap:"5px",
                          padding:"10px 4px",borderRadius:"12px",cursor:"pointer",transition:"all 0.15s",
                          background:checked?"rgba(145,71,255,0.25)":"rgba(255,255,255,0.04)",
                          border:`1px solid ${checked?"rgba(145,71,255,0.55)":"rgba(255,255,255,0.1)"}`,
                          boxShadow:checked?"0 0 10px rgba(145,71,255,0.25)":"none",
                        }}>
                          <span style={{ fontSize:"10px",fontWeight:800,letterSpacing:"0.5px",color:checked?"#bf94ff":"rgba(255,255,255,0.4)" }}>{d}</span>
                          <div style={{ width:"16px",height:"16px",borderRadius:"4px",display:"flex",alignItems:"center",justifyContent:"center",transition:"all 0.15s",
                            background:checked?"#9147ff":"transparent",
                            border:`2px solid ${checked?"#9147ff":"rgba(255,255,255,0.2)"}`,
                          }}>
                            {checked&&<svg width="9" height="9" viewBox="0 0 24 24" fill="white"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {form.days.length>0&&(
                    <div style={{ marginTop:"6px",fontSize:"11px",color:"rgba(255,255,255,0.3)",fontWeight:600 }}>
                      {form.days.sort().map(d=>DAYS_FULL[d]).join(", ")} · creates {form.days.length} stream card{form.days.length!==1?"s":""}
                    </div>
                  )}
                </div>
                <div className="field"><label>Time</label><input type="time" value={form.time} onChange={e=>set("time",e.target.value)}/></div>
              </div>
            )}

            <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:"12px" }}>
              <div className="field"><label>Category</label><select value={form.game} onChange={e=>set("game",e.target.value)}>{CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></div>
              <div className="field"><label>Duration (min)</label><input type="number" value={form.duration} onChange={e=>set("duration",+e.target.value)} min={30} max={720} step={30}/></div>
            </div>

            {/* Specific game name */}
            <div className="field">
              <label>Game <span style={{ textTransform:"none",color:"rgba(255,255,255,0.25)",fontSize:"10px" }}>(optional)</span></label>
              <input value={form.gameName||""} onChange={e=>set("gameName",e.target.value)} placeholder="e.g. Elden Ring, Valorant, GTA VI…"/>
            </div>

            <div className="field"><label>Accent Color</label><div style={{ display:"flex",gap:"10px",padding:"4px 0" }}>{COLORS.map(c=><div key={c.join()} style={{ width:"26px",height:"26px",borderRadius:"50%",background:`rgb(${c.join(",")})`,cursor:"pointer",outline:JSON.stringify(form.color)===JSON.stringify(c)?"2px solid white":"none",outlineOffset:"2px",flexShrink:0 }} onClick={()=>set("color",c)}/>)}</div></div>
            <div className="field"><label>Description</label><textarea value={form.description} onChange={e=>set("description",e.target.value)} placeholder="Tell viewers what to expect..." rows={3}/></div>

            {/* ── Viewers Welcome toggle ── */}
            <div onClick={()=>set("viewersWelcome",!form.viewersWelcome)} style={{ display:"flex",alignItems:"center",gap:"12px",padding:"14px 16px",borderRadius:"14px",cursor:"pointer",transition:"all 0.15s",
              background:form.viewersWelcome?"rgba(0,210,140,0.1)":"rgba(255,255,255,0.04)",
              border:`1px solid ${form.viewersWelcome?"rgba(0,210,140,0.45)":"rgba(255,255,255,0.1)"}`}}>
              <div style={{ width:"20px",height:"20px",borderRadius:"6px",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",transition:"all 0.15s",
                background:form.viewersWelcome?"#00d48c":"transparent",
                border:`2px solid ${form.viewersWelcome?"#00d48c":"rgba(255,255,255,0.25)"}`,
                boxShadow:form.viewersWelcome?"0 0 8px rgba(0,212,140,0.5)":"none" }}>
                {form.viewersWelcome&&<svg width="11" height="11" viewBox="0 0 24 24" fill="white"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>}
              </div>
              <div>
                <div style={{ fontSize:"13px",fontWeight:700,color:form.viewersWelcome?"#00d48c":"rgba(255,255,255,0.7)" }}>👥 Viewers Welcome</div>
                <div style={{ fontSize:"11px",color:"rgba(255,255,255,0.35)",marginTop:"2px" }}>Let viewers know they can join in</div>
              </div>
            </div>

            {/* ── Special Event Toggle ── */}
            <div onClick={()=>set("isSpecialEvent",!form.isSpecialEvent)} style={{ display:"flex",alignItems:"center",gap:"12px",padding:"14px 16px",borderRadius:"14px",cursor:"pointer",transition:"all 0.15s",background:form.isSpecialEvent?"rgba(145,71,255,0.12)":"rgba(255,255,255,0.04)",border:`1px solid ${form.isSpecialEvent?"rgba(145,71,255,0.45)":"rgba(255,255,255,0.1)"}`}}>
              <div style={{ width:"20px",height:"20px",borderRadius:"6px",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",transition:"all 0.15s",background:form.isSpecialEvent?"#9147ff":"transparent",border:`2px solid ${form.isSpecialEvent?"#9147ff":"rgba(255,255,255,0.25)"}`,boxShadow:form.isSpecialEvent?"0 0 8px rgba(145,71,255,0.5)":"none" }}>
                {form.isSpecialEvent&&<svg width="11" height="11" viewBox="0 0 24 24" fill="white"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>}
              </div>
              <div>
                <div style={{ fontSize:"13px",fontWeight:700,color:form.isSpecialEvent?"#bf94ff":"rgba(255,255,255,0.7)" }}>✨ Mark as Special Event</div>
                <div style={{ fontSize:"11px",color:"rgba(255,255,255,0.35)",marginTop:"2px" }}>Adds a glow card + opt-in for viewers</div>
              </div>
            </div>

            {form.isSpecialEvent&&(
              <div style={{ display:"flex",flexDirection:"column",gap:"14px",padding:"16px",borderRadius:"14px",background:"rgba(145,71,255,0.07)",border:"1px solid rgba(145,71,255,0.2)",animation:"fadeDown 0.2s ease" }}>
                <div className="field">
                  <label>Glow Color</label>
                  <div style={{ display:"flex",gap:"8px",flexWrap:"wrap",padding:"4px 0" }}>
                    {GLOW_PRESETS.map(p=>{ const sel=form.glowColor===p.color; const [r,g,b]=hexToRgb(p.color); return <button key={p.color} onClick={()=>set("glowColor",p.color)} style={{ padding:"5px 12px",borderRadius:"20px",border:`1px solid rgba(${r},${g},${b},${sel?0.7:0.3})`,background:sel?`rgba(${r},${g},${b},0.25)`:`rgba(${r},${g},${b},0.08)`,color:`rgb(${r},${g},${b})`,fontSize:"12px",fontWeight:700,cursor:"pointer",fontFamily:"Nunito,sans-serif",transition:"all 0.15s",boxShadow:sel?`0 0 10px rgba(${r},${g},${b},0.4)`:"none" }}>{p.label}</button>; })}
                  </div>
                  <div style={{ marginTop:"6px",padding:"9px 13px",borderRadius:"10px",border:`1px solid rgba(${hexToRgb(form.glowColor).join(",")},0.4)`,background:`rgba(${hexToRgb(form.glowColor).join(",")},0.08)`,boxShadow:`0 0 14px rgba(${hexToRgb(form.glowColor).join(",")},0.22)`,fontSize:"12px",fontWeight:600,color:`rgb(${hexToRgb(form.glowColor).join(",")})`,display:"flex",alignItems:"center",gap:"7px" }}>
                    <span style={{ width:"7px",height:"7px",borderRadius:"50%",background:`rgb(${hexToRgb(form.glowColor).join(",")})`,boxShadow:`0 0 7px rgb(${hexToRgb(form.glowColor).join(",")})`,flexShrink:0 }}/>Glow preview
                  </div>
                </div>
                <div className="field">
                  <label>Tags <span style={{ textTransform:"none",color:"rgba(255,255,255,0.25)",fontSize:"10px" }}>(comma separated)</span></label>
                  <input value={form.tags||""} onChange={e=>set("tags",e.target.value)} placeholder="Charity, Milestone, Giveaway…"/>
                </div>
              </div>
            )}
          </div>
        ):<ArtworkPanel form={form} setForm={setForm}/>}

        <div style={{ display:"flex",flexDirection:"column",gap:"10px",marginTop:"24px" }}>
          <button className="sheet-save" onClick={()=>{
            if(!canSave) return;
            const tags=form.tags&&typeof form.tags==="string"?form.tags.split(",").map(t=>t.trim()).filter(Boolean):form.tags||[];
            const base={...form,tags};
            if(form.scheduleType==="single"||form.scheduleType===undefined){
              // Convert specificDate to day-of-week for existing sort/display logic
              const d=new Date(form.specificDate+"T12:00:00");
              onSave({...base,day:d.getDay(),specificDate:form.specificDate});
            } else {
              // Multi-day: emit array, App will fan out into individual streams
              onSave({...base,multiDays:form.days});
            }
          }} disabled={!canSave}>
            {form.scheduleType==="recurring"&&form.days.length>1 ? `Save ${form.days.length} Streams` : "Save Stream"}
          </button>
          <button className="sheet-cancel" onClick={onCancel}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

// ── Planned Game Card ──────────────────────────────────────────────
function PlannedGameCard({ game, isStreamer, onEdit, onDelete }) {
  const [expanded, setExpanded] = useState(false);
  const intent = GAME_INTENT_LABELS[game.intent] || GAME_INTENT_LABELS["might"];
  const [r,g,b] = hexToRgb(intent.color);

  return (
    <div style={{ display:"flex",flexDirection:"column",gap:"0" }}>
      {/* Tile — same Steam portrait format */}
      <div
        onClick={()=>setExpanded(!expanded)}
        style={{
          position:"relative",borderRadius:"12px",overflow:"hidden",
          aspectRatio:"2/3",cursor:"pointer",background:"#0a0a18",
          border:`1.5px solid rgba(${r},${g},${b},${expanded?0.85:0.3})`,
          boxShadow:expanded?`0 0 0 2px rgba(${r},${g},${b},0.4),0 0 28px rgba(${r},${g},${b},0.3)`:`0 0 14px rgba(${r},${g},${b},0.15),0 4px 16px rgba(0,0,0,0.5)`,
          transition:"all 0.18s",
        }}
        onMouseEnter={e=>{ e.currentTarget.style.transform="scale(1.04)"; e.currentTarget.style.boxShadow=`0 0 0 2px rgba(${r},${g},${b},0.6),0 0 36px rgba(${r},${g},${b},0.35),0 8px 24px rgba(0,0,0,0.6)`; e.currentTarget.style.borderColor=`rgba(${r},${g},${b},0.8)`; }}
        onMouseLeave={e=>{ e.currentTarget.style.transform="scale(1)"; e.currentTarget.style.boxShadow=expanded?`0 0 0 2px rgba(${r},${g},${b},0.4),0 0 28px rgba(${r},${g},${b},0.3)`:`0 0 14px rgba(${r},${g},${b},0.15),0 4px 16px rgba(0,0,0,0.5)`; e.currentTarget.style.borderColor=`rgba(${r},${g},${b},${expanded?0.85:0.3})`; }}
      >
        {/* Artwork or gradient */}
        {game.artwork
          ? <img src={game.artwork.src} alt={game.title} style={{ position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover",display:"block" }}/>
          : <div style={{ position:"absolute",inset:0,
              background:`radial-gradient(ellipse 130% 65% at 50% 15%,rgba(${r},${g},${b},0.45) 0%,transparent 60%),radial-gradient(ellipse 60% 50% at 15% 85%,rgba(${Math.min(255,r+30)},${Math.round(g*0.3)},${Math.min(255,Math.round(b*1.2))},0.3) 0%,transparent 55%),linear-gradient(175deg,#0d0d20 0%,#050510 100%)` }}>
              <div style={{ position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center" }}>
                <div style={{ fontSize:"38px",opacity:0.25,filter:`drop-shadow(0 0 10px rgb(${r},${g},${b}))` }}>🎮</div>
              </div>
            </div>
        }
        {/* Bottom scrim */}
        <div style={{ position:"absolute",bottom:0,left:0,right:0,height:"75%",background:"linear-gradient(to top,rgba(0,0,0,0.96) 0%,rgba(0,0,0,0.65) 40%,transparent 100%)" }}/>
        {/* Top glow bar */}
        <div style={{ position:"absolute",top:0,left:0,right:0,height:"2px",background:`linear-gradient(90deg,transparent,rgba(${r},${g},${b},0.85),transparent)` }}/>
        {/* Intent badge top-right */}
        <div style={{ position:"absolute",top:"8px",right:"8px" }}>
          <span style={{ background:`rgba(${r},${g},${b},0.22)`,backdropFilter:"blur(8px)",border:`1px solid rgba(${r},${g},${b},0.5)`,borderRadius:"5px",padding:"2px 7px",fontSize:"8px",fontWeight:800,color:`rgb(${r},${g},${b})`,letterSpacing:"0.5px",textTransform:"uppercase",whiteSpace:"nowrap" }}>
            {intent.label}
          </span>
        </div>
        {/* Timeframe badge top-left */}
        {game.timeframe && (
          <div style={{ position:"absolute",top:"8px",left:"8px" }}>
            <span style={{ background:"rgba(0,0,0,0.6)",backdropFilter:"blur(6px)",borderRadius:"5px",padding:"2px 7px",fontSize:"8px",fontWeight:700,color:"rgba(255,255,255,0.55)",whiteSpace:"nowrap" }}>
              {game.timeframe}
            </span>
          </div>
        )}
        {/* Bottom text overlay */}
        <div style={{ position:"absolute",bottom:0,left:0,right:0,padding:"10px 10px 9px" }}>
          {game.tags?.length>0&&<div style={{ display:"flex",gap:"3px",flexWrap:"wrap",marginBottom:"4px" }}>{game.tags.slice(0,2).map(t=><span key={t} style={{ fontSize:"8px",fontWeight:800,padding:"1px 5px",borderRadius:"3px",background:"rgba(255,255,255,0.1)",color:"rgba(255,255,255,0.5)",letterSpacing:"0.5px",textTransform:"uppercase" }}>{t}</span>)}</div>}
          <div style={{ fontSize:"12px",fontWeight:800,lineHeight:1.25,textShadow:"0 1px 6px rgba(0,0,0,1)",color:"#fff",display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden" }}>{game.title}</div>
        </div>
      </div>

      {/* Expanded drawer */}
      {expanded && (
        <div onClick={e=>e.stopPropagation()} style={{ marginTop:"8px",borderRadius:"12px",overflow:"hidden",background:"rgba(0,0,0,0.5)",border:`1px solid rgba(${r},${g},${b},0.2)`,animation:"fadeDown 0.2s ease",padding:"12px 14px" }}>
          <p style={{ fontSize:"12px",color:"rgba(255,255,255,0.55)",lineHeight:1.55,marginBottom:isStreamer?"10px":"0" }}>{game.description||"No description yet."}</p>
          {isStreamer&&(
            <div style={{ display:"flex",gap:"8px",justifyContent:"flex-end" }}>
              <button className="s-btn edit" onClick={()=>onEdit(game)}>Edit</button>
              <button className="s-btn del" onClick={()=>onDelete(game.id)}>Delete</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Planned Game Form ──────────────────────────────────────────────
function PlannedGameForm({ initial, onSave, onCancel }) {
  const [form, setForm] = useState(initial || {
    title:"", intent:"planned", timeframe:"", description:"", tags:"", artwork:null,
  });
  const [section, setSection] = useState("details");
  const [artTab, setArtTab] = useState("upload");
  const [prompt, setPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const fileRef = useRef();
  const set = (k,v) => setForm(f=>({...f,[k]:v}));

  const handleFile = e => {
    const f=e.target.files[0]; if(!f) return;
    const r=new FileReader(); r.onload=ev=>set("artwork",{type:"image",src:ev.target.result}); r.readAsDataURL(f);
  };
  const handleGenerate = async () => {
    if(!prompt.trim()) return; setGenerating(true);
    try {
      const svg=await generateArtwork(prompt,form.title||"Game","Gaming");
      if(svg){const src=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml"}));set("artwork",{type:"svg",src,svg});}
    } catch{}
    setGenerating(false);
  };

  return (
    <div className="sheet-overlay" onClick={onCancel}>
      <div className="sheet" onClick={e=>e.stopPropagation()}>
        <div className="sheet-handle"/>
        <h2 className="sheet-title">🎮 {initial?"Edit Game":"Add Planned Game"}</h2>

        <div style={{ display:"flex",background:"rgba(255,255,255,0.05)",borderRadius:"12px",padding:"3px",border:"1px solid rgba(255,255,255,0.08)",marginBottom:"22px" }}>
          {[["details","Details"],["artwork","Artwork"]].map(([key,label])=>(
            <button key={key} onClick={()=>setSection(key)} style={{ flex:1,padding:"9px",borderRadius:"9px",border:"none",background:section===key?"rgba(145,71,255,0.35)":"transparent",color:section===key?"#bf94ff":"rgba(255,255,255,0.4)",fontSize:"13px",fontWeight:700,cursor:"pointer",fontFamily:"Nunito,sans-serif",transition:"all 0.15s",display:"flex",alignItems:"center",justifyContent:"center",gap:"6px" }}>
              {key==="artwork"&&form.artwork&&<span style={{ width:"7px",height:"7px",borderRadius:"50%",background:"#4ade80",display:"inline-block" }}/>}{label}
            </button>
          ))}
        </div>

        {section==="details" ? (
          <div style={{ display:"flex",flexDirection:"column",gap:"16px" }}>
            <div className="field"><label>Game Title</label><input value={form.title} onChange={e=>set("title",e.target.value)} placeholder="What game?"/></div>

            {/* Intent tabs */}
            <div className="field">
              <label>Status</label>
              <div style={{ display:"flex",flexDirection:"column",gap:"8px" }}>
                {Object.entries(GAME_INTENT_LABELS).map(([key,{label,color,desc}])=>{
                  const sel=form.intent===key;
                  const [r,g,b]=hexToRgb(color);
                  return (
                    <div key={key} onClick={()=>set("intent",key)} style={{ display:"flex",alignItems:"center",gap:"12px",padding:"11px 14px",borderRadius:"12px",cursor:"pointer",transition:"all 0.15s",
                      background:sel?`rgba(${r},${g},${b},0.12)`:"rgba(255,255,255,0.04)",
                      border:`1px solid rgba(${r},${g},${b},${sel?0.5:0.1})`,
                      boxShadow:sel?`0 0 10px rgba(${r},${g},${b},0.15)`:"none",
                    }}>
                      <div style={{ width:"18px",height:"18px",borderRadius:"5px",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",transition:"all 0.15s",
                        background:sel?color:"transparent",border:`2px solid rgba(${r},${g},${b},${sel?1:0.35})`,
                        boxShadow:sel?`0 0 8px rgba(${r},${g},${b},0.5)`:"none" }}>
                        {sel&&<svg width="10" height="10" viewBox="0 0 24 24" fill="white"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>}
                      </div>
                      <div>
                        <div style={{ fontSize:"13px",fontWeight:700,color:sel?`rgb(${r},${g},${b})`:"rgba(255,255,255,0.7)" }}>{label}</div>
                        <div style={{ fontSize:"11px",color:"rgba(255,255,255,0.3)",marginTop:"1px" }}>{desc}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="field">
              <label>Expected Timeframe</label>
              <input value={form.timeframe} onChange={e=>set("timeframe",e.target.value)} placeholder="e.g. Spring 2026, June 2026, Q3 2026…"/>
            </div>
            <div className="field"><label>Tags <span style={{ textTransform:"none",color:"rgba(255,255,255,0.25)",fontSize:"10px" }}>(comma separated)</span></label>
              <input value={form.tags||""} onChange={e=>set("tags",e.target.value)} placeholder="RPG, Indie, Horror…"/>
            </div>
            <div className="field"><label>Description</label>
              <textarea value={form.description} onChange={e=>set("description",e.target.value)} placeholder="Why are you interested? What do you expect?" rows={3}/>
            </div>
          </div>
        ) : (
          /* Artwork tab */
          <div style={{ display:"flex",flexDirection:"column",gap:"12px" }}>
            {form.artwork ? (
              <div style={{ position:"relative",borderRadius:"14px",overflow:"hidden",aspectRatio:"2/3",background:"#0a0a18",maxHeight:"240px" }}>
                <img src={form.artwork.src} alt="" style={{ width:"100%",height:"100%",objectFit:"cover" }}/>
                <button onClick={()=>set("artwork",null)} style={{ position:"absolute",top:"8px",right:"8px",background:"rgba(0,0,0,0.7)",border:"1px solid rgba(255,255,255,0.2)",borderRadius:"8px",padding:"5px 8px",cursor:"pointer",color:"rgba(255,100,100,0.9)",display:"flex",alignItems:"center",gap:"4px",fontSize:"11px",fontWeight:700,fontFamily:"Nunito,sans-serif" }}><TrashIcon/> Remove</button>
              </div>
            ) : (
              <div style={{ borderRadius:"14px",border:"1px dashed rgba(255,255,255,0.15)",background:"rgba(255,255,255,0.03)",aspectRatio:"2/3",maxHeight:"240px",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:"8px",color:"rgba(255,255,255,0.25)" }}><span style={{ fontSize:"28px" }}>🎮</span><span style={{ fontSize:"13px",fontWeight:600 }}>No cover art yet</span></div>
            )}
            <div style={{ display:"flex",background:"rgba(255,255,255,0.05)",borderRadius:"12px",padding:"3px",border:"1px solid rgba(255,255,255,0.08)" }}>
              {[["upload","Upload",<UploadIcon/>],["generate","AI Generate",<SparkleIcon/>]].map(([key,label,icon])=>(
                <button key={key} onClick={()=>setArtTab(key)} style={{ flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:"6px",padding:"8px",borderRadius:"9px",border:"none",background:artTab===key?"rgba(145,71,255,0.35)":"transparent",color:artTab===key?"#bf94ff":"rgba(255,255,255,0.4)",fontSize:"12px",fontWeight:700,cursor:"pointer",fontFamily:"Nunito,sans-serif",transition:"all 0.15s" }}>{icon}{label}</button>
              ))}
            </div>
            {artTab==="upload"&&(<div><input ref={fileRef} type="file" accept="image/*" onChange={handleFile} style={{ display:"none" }}/><button onClick={()=>fileRef.current.click()} style={{ width:"100%",padding:"12px",borderRadius:"12px",background:"rgba(255,255,255,0.06)",border:"1px solid rgba(255,255,255,0.12)",color:"rgba(255,255,255,0.7)",fontSize:"13px",fontWeight:700,cursor:"pointer",fontFamily:"Nunito,sans-serif",display:"flex",alignItems:"center",justifyContent:"center",gap:"8px" }}><UploadIcon/> Choose Cover Art</button></div>)}
            {artTab==="generate"&&(<div style={{ display:"flex",flexDirection:"column",gap:"10px" }}><textarea value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder={`Describe the game art style… "dark fantasy castle at dusk" or "neon cyberpunk city"`} rows={3} style={{ background:"rgba(255,255,255,0.07)",border:"1px solid rgba(255,255,255,0.1)",borderRadius:"12px",color:"#fff",padding:"11px 14px",fontFamily:"Nunito,sans-serif",fontSize:"13px",outline:"none",resize:"vertical",lineHeight:1.5 }}/><button onClick={handleGenerate} disabled={generating||!prompt.trim()} style={{ width:"100%",padding:"12px",borderRadius:"12px",background:generating?"rgba(145,71,255,0.2)":"rgba(145,71,255,0.35)",border:"1px solid rgba(145,71,255,0.5)",color:generating?"rgba(191,148,255,0.5)":"#bf94ff",fontSize:"13px",fontWeight:800,cursor:generating?"not-allowed":"pointer",fontFamily:"Nunito,sans-serif",display:"flex",alignItems:"center",justifyContent:"center",gap:"8px" }}>{generating?<><span style={{ animation:"spin 1s linear infinite",display:"inline-block" }}>✦</span> Generating…</>:<><SparkleIcon/> Generate Art</>}</button></div>)}
          </div>
        )}

        <div style={{ display:"flex",flexDirection:"column",gap:"10px",marginTop:"24px" }}>
          <button className="sheet-save" onClick={()=>form.title&&onSave({...form,tags:typeof form.tags==="string"?form.tags.split(",").map(t=>t.trim()).filter(Boolean):form.tags||[]})} disabled={!form.title}>Save Game</button>
          <button className="sheet-cancel" onClick={onCancel}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

const GAME_INTENT_LABELS = {
  "planned":      { label:"Planned",        color:"#4ade80", desc:"Definitely streaming this" },
  "interested":   { label:"Interested In",  color:"#9147ff", desc:"Looking forward to this one" },
  "might":        { label:"Might Check Out", color:"#facc15", desc:"On the radar, not confirmed" },
};

const INITIAL_PLANNED_GAMES = [
  { id:2001, title:"Elden Ring DLC", intent:"planned", timeframe:"June 2026", artwork:null, description:"Finally getting to the Shadow of the Erdtree expansion. Expect a long play series.", tags:["RPG","Soulslike"] },
  { id:2002, title:"Hollow Knight: Silksong", intent:"interested", timeframe:"Summer 2026", artwork:null, description:"Been waiting years for this. Day one stream guaranteed if it actually drops.", tags:["Indie","Metroidvania"] },
  { id:2003, title:"GTA VI", intent:"might", timeframe:"2026", artwork:null, description:"Everyone's talking about it. Might dip in on launch week.", tags:["Open World"] },
];

// ── App ────────────────────────────────────────────────────────────
export default function App() {
  const [schedule,setSchedule]=useState(INITIAL_SCHEDULE);
  const [specialEvents,setSpecialEvents]=useState(INITIAL_SPECIAL_EVENTS);
  const [plannedGames,setPlannedGames]=useState(INITIAL_PLANNED_GAMES);
  const [comments,setComments]=useState(INITIAL_COMMENTS);
  const [isStreamer,setIsStreamer]=useState(false);
  const [showForm,setShowForm]=useState(false);
  const [showEventForm,setShowEventForm]=useState(false);
  const [showGameForm,setShowGameForm]=useState(false);
  const [editStream,setEditStream]=useState(null);
  const [editEvent,setEditEvent]=useState(null);
  const [editGame,setEditGame]=useState(null);
  const [activeStreamId,setActiveStreamId]=useState(null);
  const [eventDetail,setEventDetail]=useState(null); // event object to show in modal
  const streamRefs=useRef({});
  const [viewerId]=useState(()=>{ const k="streamViewer_id"; let v=localStorage.getItem(k); if(!v){v="v_"+Math.random().toString(36).slice(2,9);localStorage.setItem(k,v);} return v; });
  const nextId=()=>Math.max(0,...schedule.map(s=>s.id))+1;

  // Sort by actual days until — uses specificDate when available, weekday otherwise
  const sorted=[...schedule].sort((a,b)=>{
    const da=streamDaysUntil(a), db=streamDaysUntil(b);
    return da!==db ? da-db : a.time.localeCompare(b.time);
  });
  const heroStream=sorted.find(s=>isStreamToday(s))||sorted[0];
  const allUpcoming=sorted.filter(s=>s.id!==heroStream?.id);
  // Strict calendar split: ≤7 real days away → Upcoming; >7 → Special Events
  const upcomingStreams=allUpcoming.filter(s=>streamDaysUntil(s)<=7);
  const beyondStreams=allUpcoming.filter(s=>streamDaysUntil(s)>7);
  const sortedEvents=[...specialEvents].sort((a,b)=>new Date(a.date)-new Date(b.date));

  const handleSave=form=>{
    if(editStream){
      setSchedule(s=>s.map(x=>x.id===editStream.id?{...form,id:editStream.id}:x));
    } else if(form.multiDays&&form.multiDays.length>0){
      const base=Date.now();
      const newStreams=form.multiDays.map((day,i)=>({...form,day,id:base+i,multiDays:undefined}));
      setSchedule(s=>[...s,...newStreams]);
      const nc={}; newStreams.forEach(s=>{nc[s.id]=[];}); setComments(c=>({...c,...nc}));
    } else {
      const id=nextId();
      setSchedule(s=>[...s,{...form,id,multiDays:undefined}]);
      setComments(c=>({...c,[id]:[]}));
    }
    setShowForm(false); setEditStream(null);
  };
  const handleStatusChange=(id,status)=>setSchedule(s=>s.map(x=>x.id===id?{...x,status}:x));
  const handleDelete=id=>{ setSchedule(s=>s.filter(x=>x.id!==id));setComments(c=>{const n={...c};delete n[id];return n;}); };

  const handleEventSave=form=>{ if(editEvent)setSpecialEvents(e=>e.map(x=>x.id===editEvent.id?{...form,id:editEvent.id,optIns:x.optIns}:x));else setSpecialEvents(e=>[...e,{...form,id:nextEventId(),optIns:[]}]); setShowEventForm(false);setEditEvent(null); };
  const handleEventStatusChange=(id,status)=>setSpecialEvents(e=>e.map(x=>x.id===id?{...x,status}:x));
  const handleEventDelete=id=>setSpecialEvents(e=>e.filter(x=>x.id!==id));
  const handleOptIn=(eventId,vid)=>setSpecialEvents(e=>e.map(x=>{ if(x.id!==eventId)return x; const has=x.optIns.includes(vid); return {...x,optIns:has?x.optIns.filter(v=>v!==vid):[...x.optIns,vid]}; }));

  const nextGameId=()=>Math.max(0,...plannedGames.map(g=>g.id))+1;
  const handleGameSave=form=>{ if(editGame)setPlannedGames(g=>g.map(x=>x.id===editGame.id?{...form,id:editGame.id}:x));else setPlannedGames(g=>[...g,{...form,id:nextGameId()}]); setShowGameForm(false);setEditGame(null); };
  const handleGameDelete=id=>setPlannedGames(g=>g.filter(x=>x.id!==id));

  const handleDayClick=(streamId,dayIdx)=>{ if(heroStream&&streamId===heroStream.id){window.scrollTo({top:0,behavior:"smooth"});return;} setActiveStreamId(streamId); setTimeout(()=>{ const el=streamRefs.current[streamId]; if(el)el.scrollIntoView({behavior:"smooth",block:"start"}); },50); };
  const handleAddComment=(streamId,comment)=>setComments(c=>({...c,[streamId]:[...(c[streamId]||[]),comment]}));
  const handleDeleteComment=(streamId,commentId)=>setComments(c=>({...c,[streamId]:(c[streamId]||[]).filter(cm=>cm.id!==commentId)}));
  const handleToggleReaction=(streamId,commentId,emoji,vid)=>setComments(c=>({...c,[streamId]:(c[streamId]||[]).map(cm=>{ if(cm.id!==commentId)return cm; const existing=cm.reactions[emoji]||[]; const updated=existing.includes(vid)?existing.filter(x=>x!==vid):[...existing,vid]; return {...cm,reactions:{...cm.reactions,[emoji]:updated}}; })}));

  const commentProps={ comments,onAddComment:handleAddComment,onToggleReaction:handleToggleReaction,onDeleteComment:handleDeleteComment,isStreamer,viewerId };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Nunito:wght@200;300;400;500;600;700;800&display=swap');
        *,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
        html{-webkit-font-smoothing:antialiased;}
        body{background:#000;font-family:'Nunito',-apple-system,BlinkMacSystemFont,sans-serif;}
        ::-webkit-scrollbar{display:none;}
        .app{min-height:100vh;background:#060610;color:#fff;overflow-x:hidden;}
        @keyframes fadeUp{from{opacity:0;transform:translateY(18px);}to{opacity:1;transform:translateY(0);}}
        @keyframes fadeDown{from{opacity:0;transform:translateY(-6px);}to{opacity:1;transform:translateY(0);}}
        @keyframes fadeIn{from{opacity:0;}to{opacity:1;}}
        @keyframes slideUp{from{transform:translateY(100%);}to{transform:translateY(0);}}
        @keyframes spin{from{transform:rotate(0deg);}to{transform:rotate(360deg);}}
        @keyframes pulse{0%,100%{opacity:1;transform:scale(1);}50%{opacity:0.5;transform:scale(0.7);}}
        @keyframes glowPulse{0%,100%{opacity:0.6;}50%{opacity:1;}}
        .glass{background:rgba(255,255,255,0.07);backdrop-filter:blur(40px);-webkit-backdrop-filter:blur(40px);border:1px solid rgba(255,255,255,0.11);border-radius:22px;}
        .top-bar{position:absolute;top:0;left:0;right:0;z-index:10;display:flex;justify-content:space-between;align-items:center;padding:48px 20px 16px;}
        .top-bar-label{font-size:13px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:rgba(255,255,255,0.6);}
        .mode-pill{background:rgba(0,0,0,0.35);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,0.2);border-radius:20px;padding:7px 14px;font-size:12px;font-weight:700;color:rgba(255,255,255,0.75);cursor:pointer;font-family:'Nunito',sans-serif;white-space:nowrap;transition:all 0.2s;}
        .mode-pill.streamer{background:rgba(145,71,255,0.35);border-color:rgba(145,71,255,0.6);color:#bf94ff;}
        .action-btn{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:12px;border:1px solid rgba(255,255,255,0.18);background:rgba(255,255,255,0.1);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);font-family:'Nunito',sans-serif;font-size:12px;font-weight:700;color:rgba(255,255,255,0.8);cursor:pointer;text-decoration:none;transition:all 0.15s;}
        .action-btn:hover{background:rgba(255,255,255,0.2);color:#fff;}
        .status-btn{display:inline-flex;align-items:center;gap:5px;padding:7px 14px;border-radius:10px;font-family:'Nunito',sans-serif;font-size:12px;font-weight:700;cursor:pointer;transition:all 0.15s;border:none;}
        .status-btn.confirm{background:rgba(74,222,128,0.18);border:1px solid rgba(74,222,128,0.4);color:#4ade80;}
        .status-btn.confirm:hover{background:rgba(74,222,128,0.3);}
        .status-btn.cancel-stream{background:rgba(248,113,113,0.15);border:1px solid rgba(248,113,113,0.35);color:#f87171;}
        .status-btn.cancel-stream:hover{background:rgba(248,113,113,0.28);}
        .s-btn{padding:6px 16px;border-radius:10px;font-family:'Nunito',sans-serif;font-size:12px;font-weight:700;cursor:pointer;transition:all 0.15s;}
        .s-btn.edit{background:rgba(145,71,255,0.15);border:1px solid rgba(145,71,255,0.4);color:#bf94ff;}
        .s-btn.edit:hover{background:rgba(145,71,255,0.3);}
        .s-btn.del{background:rgba(255,80,80,0.1);border:1px solid rgba(255,80,80,0.3);color:rgba(255,130,130,0.9);}
        .s-btn.del:hover{background:rgba(255,80,80,0.22);}
        .sheet-overlay{position:fixed;inset:0;background:rgba(0,0,0,0.65);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);z-index:100;display:flex;align-items:flex-end;justify-content:center;animation:fadeIn 0.2s ease;}
        .sheet{background:#181828;border:1px solid rgba(255,255,255,0.1);border-radius:26px 26px 0 0;padding:12px 22px 40px;width:100%;max-width:520px;max-height:92vh;overflow-y:auto;animation:slideUp 0.3s cubic-bezier(0.32,0.72,0,1);}
        .sheet-handle{width:36px;height:4px;background:rgba(255,255,255,0.2);border-radius:2px;margin:0 auto 20px;}
        .sheet-title{font-size:22px;font-weight:800;margin-bottom:22px;letter-spacing:-0.3px;}
        .field{display:flex;flex-direction:column;gap:6px;}
        .field label{font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:rgba(255,255,255,0.4);}
        .field input,.field select,.field textarea{background:rgba(255,255,255,0.07);border:1px solid rgba(255,255,255,0.1);border-radius:12px;color:#fff;padding:11px 14px;font-family:'Nunito',sans-serif;font-size:14px;font-weight:500;outline:none;transition:border-color 0.15s;-webkit-appearance:none;}
        .field input:focus,.field select:focus,.field textarea:focus{border-color:rgba(145,71,255,0.6);background:rgba(145,71,255,0.08);}
        .field select option{background:#181828;}
        .field textarea{resize:vertical;}
        .sheet-save{background:#9147ff;border:none;border-radius:14px;padding:14px;font-family:'Nunito',sans-serif;font-size:15px;font-weight:800;color:#fff;cursor:pointer;transition:all 0.15s;width:100%;}
        .sheet-save:hover:not(:disabled){background:#7c3aed;}
        .sheet-save:disabled{opacity:0.35;cursor:not-allowed;}
        .sheet-cancel{background:rgba(255,255,255,0.07);border:1px solid rgba(255,255,255,0.1);border-radius:14px;padding:13px;width:100%;font-family:'Nunito',sans-serif;font-size:15px;font-weight:700;color:rgba(255,255,255,0.55);cursor:pointer;transition:all 0.15s;}
        .sheet-cancel:hover{color:#fff;background:rgba(255,255,255,0.12);}
        .legend{display:flex;gap:14px;align-items:center;padding:10px 18px;}
        .legend-item{display:flex;align-items:center;gap:5px;font-size:11px;font-weight:700;color:rgba(255,255,255,0.45);letter-spacing:0.3px;}
        .legend-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0;}
      `}</style>

      <div className="app">
        {/* Hero */}
        <div style={{ position:"relative" }}>
          <div className="top-bar">
            <div className="top-bar-label">📺 Stream Schedule</div>
            <button className={`mode-pill ${isStreamer?"streamer":""}`} onClick={()=>setIsStreamer(!isStreamer)}>
              {isStreamer?"🎙 Streamer":"👁 Viewer"}
            </button>
          </div>
          {heroStream
            ? <TodayHero stream={heroStream} isStreamer={isStreamer} onEdit={st=>{setEditStream(st);setShowForm(true);}} onDelete={handleDelete} onStatusChange={handleStatusChange} {...commentProps}/>
            : <div style={{ minHeight:"320px",background:"linear-gradient(160deg,#0c1a3a,#05050f)",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",color:"rgba(255,255,255,0.3)",padding:"80px 24px 40px" }}>
                <div style={{ fontSize:"48px",marginBottom:"12px" }}>📅</div>
                <div style={{ fontSize:"20px",fontWeight:700 }}>No streams scheduled</div>
                {isStreamer&&<button onClick={()=>setShowForm(true)} style={{ marginTop:"16px",background:"#9147ff",border:"none",borderRadius:"12px",padding:"10px 24px",color:"#fff",fontFamily:"Nunito,sans-serif",fontSize:"14px",fontWeight:700,cursor:"pointer" }}>+ Add Stream</button>}
              </div>
          }
        </div>

        <div style={{ paddingBottom:"40px" }}>
          {/* 7-Day strip */}
          <div className="glass" style={{ margin:"12px 16px 12px",padding:"14px 10px 10px",animation:"fadeUp 0.5s ease both",animationDelay:"60ms" }}>
            <div style={{ fontSize:"11px",fontWeight:700,letterSpacing:"1.2px",textTransform:"uppercase",color:"rgba(255,255,255,0.35)",padding:"0 8px",marginBottom:"10px" }}>7-Day View</div>
            <WeeklyDayStrip schedule={schedule} onDayClick={handleDayClick}/>
            <div className="legend">{[["#facc15","Pending"],["#4ade80","Confirmed"],["#f87171","Cancelled"]].map(([color,label])=>(<div key={label} className="legend-item"><span className="legend-dot" style={{ background:color,boxShadow:`0 0 4px ${color}88` }}/>{label}</div>))}</div>
          </div>

          {/* Upcoming streams */}
          {upcomingStreams.length>0&&(
            <div className="glass" style={{ margin:"0 16px 12px",overflow:"hidden",animation:"fadeUp 0.5s ease both",animationDelay:"120ms" }}>
              <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",padding:"16px 18px 12px",borderBottom:"1px solid rgba(255,255,255,0.07)" }}>
                <div style={{ fontSize:"11px",fontWeight:700,letterSpacing:"1.2px",textTransform:"uppercase",color:"rgba(255,255,255,0.35)" }}>Upcoming · {upcomingStreams.length}</div>
                {isStreamer&&<button onClick={()=>{setEditStream(null);setShowForm(true);}} style={{ background:"rgba(145,71,255,0.25)",border:"1px solid rgba(145,71,255,0.4)",borderRadius:"16px",padding:"6px 14px",fontSize:"12px",fontWeight:700,color:"#bf94ff",cursor:"pointer",fontFamily:"Nunito,sans-serif" }}>+ Add</button>}
              </div>
              {/* Regular streams — rows */}
              {upcomingStreams.filter(s=>!s.isSpecialEvent).map((s,i)=>(
                <StreamRow key={s.id} stream={s} index={i} isStreamer={isStreamer} onEdit={st=>{setEditStream(st);setShowForm(true);}} onDelete={handleDelete} onStatusChange={handleStatusChange} {...commentProps}
                  forceOpen={activeStreamId===s.id} onForceOpenDone={()=>setActiveStreamId(null)} rowRef={el=>streamRefs.current[s.id]=el}/>
              ))}
              {/* Special-event-flagged streams — tile grid */}
              {upcomingStreams.filter(s=>s.isSpecialEvent).length > 0 && (
                <div style={{ padding:"14px 14px 16px", display:"grid", gridTemplateColumns:"1fr 1fr", gap:"12px",
                  borderTop: upcomingStreams.filter(s=>!s.isSpecialEvent).length > 0 ? "1px solid rgba(255,255,255,0.07)" : "none"
                }}>
                  {upcomingStreams.filter(s=>s.isSpecialEvent).map(s=>{
                    const dateStr = s.specificDate || getNext(s.day,s.time).toISOString().split("T")[0];
                    const eventShape={id:s.id,title:s.title,date:dateStr,time:s.time,description:s.description,glowColor:s.glowColor||"#9147ff",artwork:s.artwork,status:s.status,optIns:s.optIns||[],tags:s.tags||[]};
                    return <SpecialEventCard key={s.id} event={eventShape} isStreamer={isStreamer} viewerId={viewerId}
                      onEdit={()=>{setEditStream(s);setShowForm(true);}}
                      onDelete={handleDelete} onStatusChange={handleStatusChange}
                      onOpenDetail={setEventDetail}
                      onOptIn={(eid,vid)=>setSchedule(sc=>sc.map(x=>{ if(x.id!==eid)return x; const has=(x.optIns||[]).includes(vid); return {...x,optIns:has?(x.optIns||[]).filter(v=>v!==vid):[...(x.optIns||[]),vid]}; }))}/>;
                  })}
                </div>
              )}
            </div>
          )}
          {isStreamer&&upcomingStreams.length===0&&(
            <div style={{ margin:"0 16px 12px",textAlign:"center" }}>
              <button onClick={()=>{setEditStream(null);setShowForm(true);}} style={{ background:"rgba(145,71,255,0.25)",border:"1px solid rgba(145,71,255,0.4)",borderRadius:"16px",padding:"10px 22px",fontSize:"13px",fontWeight:700,color:"#bf94ff",cursor:"pointer",fontFamily:"Nunito,sans-serif" }}>+ Add Stream</button>
            </div>
          )}

          {/* ── Special Events (beyond 7 days) ── */}
          {(beyondStreams.length > 0 || sortedEvents.length > 0) && (
            <div className="glass" style={{ margin:"0 16px 12px", overflow:"hidden", animation:"fadeUp 0.5s ease both", animationDelay:"160ms" }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"16px 18px 12px", borderBottom:"1px solid rgba(255,255,255,0.07)" }}>
                <div>
                  <div style={{ fontSize:"11px", fontWeight:700, letterSpacing:"1.2px", textTransform:"uppercase", color:"rgba(255,255,255,0.35)" }}>
                    Special Events · {beyondStreams.length + sortedEvents.length}
                  </div>
                  <div style={{ fontSize:"11px", color:"rgba(255,255,255,0.2)", fontWeight:500, marginTop:"2px" }}>More than 7 days away</div>
                </div>
                {isStreamer && (
                  <div style={{ display:"flex", gap:"8px" }}>
                    <button onClick={()=>{setEditStream(null);setShowForm(true);}} style={{ background:"rgba(145,71,255,0.2)", border:"1px solid rgba(145,71,255,0.35)", borderRadius:"14px", padding:"6px 12px", fontSize:"12px", fontWeight:700, color:"#bf94ff", cursor:"pointer", fontFamily:"Nunito,sans-serif" }}>+ Stream</button>
                    <button onClick={()=>{setEditEvent(null);setShowEventForm(true);}} style={{ background:"linear-gradient(135deg,rgba(145,71,255,0.25),rgba(236,72,153,0.15))", border:"1px solid rgba(145,71,255,0.4)", borderRadius:"14px", padding:"6px 12px", fontSize:"12px", fontWeight:700, color:"#bf94ff", cursor:"pointer", fontFamily:"Nunito,sans-serif", display:"flex", alignItems:"center", gap:"4px" }}><StarIcon/> Event</button>
                  </div>
                )}
              </div>

              {/* Regular (non-special) beyond streams — full-width rows */}
              {beyondStreams.filter(s=>!s.isSpecialEvent).map(s=>(
                <StreamRow key={s.id} stream={s} isStreamer={isStreamer}
                  onEdit={st=>{setEditStream(st);setShowForm(true);}} onDelete={handleDelete} onStatusChange={handleStatusChange} {...commentProps}
                  forceOpen={activeStreamId===s.id} onForceOpenDone={()=>setActiveStreamId(null)} rowRef={el=>streamRefs.current[s.id]=el}/>
              ))}

              {/* All tile cards — special-flagged streams + standalone SpecialEventForm events */}
              {(() => {
                const specialBeyond = beyondStreams.filter(s=>s.isSpecialEvent);
                const allTiles = [...specialBeyond, ...sortedEvents];
                if(allTiles.length === 0) return null;
                return (
                  <div style={{ padding:"14px 14px 16px", display:"grid", gridTemplateColumns:"1fr 1fr", gap:"12px",
                    borderTop: beyondStreams.filter(s=>!s.isSpecialEvent).length > 0 ? "1px solid rgba(255,255,255,0.07)" : "none"
                  }}>
                    {specialBeyond.map(s=>{
                      const dateStr = s.specificDate || getNext(s.day,s.time).toISOString().split("T")[0];
                      const eventShape={id:s.id,title:s.title,date:dateStr,time:s.time,description:s.description,glowColor:s.glowColor||"#9147ff",artwork:s.artwork,status:s.status,optIns:s.optIns||[],tags:s.tags||[]};
                      return <SpecialEventCard key={s.id} event={eventShape} isStreamer={isStreamer} viewerId={viewerId}
                        onEdit={()=>{setEditStream(s);setShowForm(true);}}
                        onDelete={handleDelete} onStatusChange={handleStatusChange}
                        onOpenDetail={setEventDetail}
                        onOptIn={(eid,vid)=>setSchedule(sc=>sc.map(x=>{ if(x.id!==eid)return x; const has=(x.optIns||[]).includes(vid); return {...x,optIns:has?(x.optIns||[]).filter(v=>v!==vid):[...(x.optIns||[]),vid]}; }))}/>;
                    })}
                    {sortedEvents.map(event=>(
                      <SpecialEventCard key={event.id} event={event} isStreamer={isStreamer} viewerId={viewerId}
                        onEdit={ev=>{setEditEvent({...ev,tags:ev.tags?.join(", ")||""});setShowEventForm(true);}}
                        onDelete={handleEventDelete} onStatusChange={handleEventStatusChange}
                        onOpenDetail={setEventDetail}
                        onOptIn={handleOptIn}/>
                    ))}
                  </div>
                );
              })()}
            </div>
          )}

          {/* Streamer add buttons when both sections are empty */}
          {isStreamer && beyondStreams.length===0 && sortedEvents.length===0 && upcomingStreams.length===0 && (
            <div style={{ margin:"0 16px 12px", textAlign:"center" }}>
              <button onClick={()=>{setEditStream(null);setShowForm(true);}} style={{ background:"rgba(145,71,255,0.25)", border:"1px solid rgba(145,71,255,0.4)", borderRadius:"16px", padding:"10px 22px", fontSize:"13px", fontWeight:700, color:"#bf94ff", cursor:"pointer", fontFamily:"Nunito,sans-serif" }}>+ Add Stream</button>
            </div>
          )}

          {/* Stats */}
          <div className="glass" style={{ margin:"0 16px 12px",padding:0,overflow:"hidden",animation:"fadeUp 0.5s ease both",animationDelay:"240ms" }}>
            <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr" }}>
              {[
                {label:"Total",val:schedule.length,sub:"streams"},
                {label:"Confirmed",val:schedule.filter(s=>s.status==="confirmed").length,sub:"going live",color:"#4ade80"},
                {label:"Pending",val:schedule.filter(s=>s.status==="pending").length,sub:"to confirm",color:"#facc15"},
                {label:"Planned",val:plannedGames.filter(g=>g.intent==="planned").length,sub:"games",color:"#4ade80"},
              ].map((cell,i)=>(
                <div key={cell.label} style={{ padding:"16px 12px",textAlign:"center",borderBottom:i<2?"1px solid rgba(255,255,255,0.07)":"none",borderRight:i%2===0?"1px solid rgba(255,255,255,0.07)":"none" }}>
                  <div style={{ fontSize:"10px",fontWeight:700,letterSpacing:"1.2px",textTransform:"uppercase",color:"rgba(255,255,255,0.35)",marginBottom:"5px" }}>{cell.label}</div>
                  <div style={{ fontSize:"24px",fontWeight:800,lineHeight:1.1,color:cell.color||"#fff" }}>{cell.val}</div>
                  <div style={{ fontSize:"11px",fontWeight:500,color:"rgba(255,255,255,0.4)",marginTop:"2px" }}>{cell.sub}</div>
                </div>
              ))}
            </div>
          </div>

          {/* ── Planned Games ── */}
          <div style={{ margin:"0 16px 12px", animation:"fadeUp 0.5s ease both", animationDelay:"280ms" }}>
            <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:"14px",padding:"0 2px" }}>
              <div>
                <div style={{ fontSize:"11px",fontWeight:700,letterSpacing:"1.2px",textTransform:"uppercase",color:"rgba(255,255,255,0.35)",marginBottom:"3px" }}>Planned Games</div>
                <div style={{ fontSize:"11px",color:"rgba(255,255,255,0.2)",fontWeight:500 }}>What's coming to the stream</div>
              </div>
              {isStreamer&&(
                <button onClick={()=>{setEditGame(null);setShowGameForm(true);}} style={{ background:"rgba(74,222,128,0.15)",border:"1px solid rgba(74,222,128,0.35)",borderRadius:"14px",padding:"7px 14px",fontSize:"12px",fontWeight:700,color:"#4ade80",cursor:"pointer",fontFamily:"Nunito,sans-serif",display:"flex",alignItems:"center",gap:"5px",flexShrink:0 }}>
                  🎮 Add Game
                </button>
              )}
            </div>

            {/* Intent filter tabs */}
            {plannedGames.length > 0 && (
              <div style={{ display:"flex",gap:"6px",marginBottom:"14px",flexWrap:"wrap" }}>
                {Object.entries(GAME_INTENT_LABELS).map(([key,{label,color}])=>{
                  const count=plannedGames.filter(g=>g.intent===key).length;
                  if(count===0) return null;
                  const [r,g,b]=hexToRgb(color);
                  return (
                    <span key={key} style={{ fontSize:"10px",fontWeight:800,padding:"4px 10px",borderRadius:"20px",background:`rgba(${r},${g},${b},0.12)`,color:`rgba(${r},${g},${b},0.85)`,border:`1px solid rgba(${r},${g},${b},0.2)`,letterSpacing:"0.3px" }}>
                      {label} · {count}
                    </span>
                  );
                })}
              </div>
            )}

            {plannedGames.length === 0 ? (
              <div style={{ textAlign:"center",padding:"32px 20px",background:"rgba(255,255,255,0.03)",border:"1px dashed rgba(255,255,255,0.08)",borderRadius:"18px",color:"rgba(255,255,255,0.25)" }}>
                <div style={{ fontSize:"32px",marginBottom:"8px" }}>🎮</div>
                <div style={{ fontSize:"14px",fontWeight:600 }}>{isStreamer?"Add games you're planning to stream!":"No planned games yet."}</div>
              </div>
            ) : (
              // Group by intent
              Object.entries(GAME_INTENT_LABELS).map(([intentKey,{label,color}])=>{
                const games=plannedGames.filter(g=>g.intent===intentKey);
                if(games.length===0) return null;
                const [r,g,b]=hexToRgb(color);
                return (
                  <div key={intentKey} style={{ marginBottom:"18px" }}>
                    <div style={{ fontSize:"11px",fontWeight:700,letterSpacing:"1px",textTransform:"uppercase",color:`rgba(${r},${g},${b},0.7)`,marginBottom:"10px",display:"flex",alignItems:"center",gap:"7px" }}>
                      <span style={{ width:"6px",height:"6px",borderRadius:"50%",background:`rgb(${r},${g},${b})`,boxShadow:`0 0 6px rgb(${r},${g},${b})`,display:"inline-block",flexShrink:0 }}/>
                      {label}
                    </div>
                    <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:"10px" }}>
                      {games.map(game=>(
                        <PlannedGameCard key={game.id} game={game} isStreamer={isStreamer}
                          onEdit={g=>{setEditGame({...g,tags:g.tags?.join(", ")||""});setShowGameForm(true);}}
                          onDelete={handleGameDelete}/>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {showForm&&<StreamForm initial={editStream} onSave={handleSave} onCancel={()=>{setShowForm(false);setEditStream(null);}}/>}
      {showEventForm&&<SpecialEventForm initial={editEvent} onSave={handleEventSave} onCancel={()=>{setShowEventForm(false);setEditEvent(null);}}/>}
      {showGameForm&&<PlannedGameForm initial={editGame} onSave={handleGameSave} onCancel={()=>{setShowGameForm(false);setEditGame(null);}}/>}
      {eventDetail&&<EventDetailModal
        event={eventDetail} isStreamer={isStreamer} viewerId={viewerId}
        onClose={()=>setEventDetail(null)}
        onOptIn={(eid,vid)=>{
          handleOptIn(eid,vid);
          setEventDetail(ev=>{ const has=ev.optIns.includes(vid); return {...ev,optIns:has?ev.optIns.filter(v=>v!==vid):[...ev.optIns,vid]}; });
        }}
        onEdit={ev=>{setEditEvent({...ev,tags:ev.tags?.join(", ")||""});setShowEventForm(true);setEventDetail(null);}}
        onDelete={id=>{handleEventDelete(id);setEventDetail(null);}}
        onStatusChange={(id,status)=>{handleEventStatusChange(id,status);setEventDetail(ev=>({...ev,status}));}}
      />}
    </>
  );
}
