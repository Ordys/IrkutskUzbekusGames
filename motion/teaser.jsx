import React from "react";
import {createRoot} from "react-dom/client";
import {Player} from "@remotion/player";
import {AbsoluteFill, Html5Audio, Sequence, interpolate, useCurrentFrame, useVideoConfig} from "remotion";

const clamp = {extrapolateLeft: "clamp", extrapolateRight: "clamp"};
const art = (name) => "assets/art/" + name + ".webp";

function Shot({image, line, fadeIn = true, still = false, logo = false}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const scale = still ? 1 : interpolate(frame, [0, 4.5 * fps], [1, 1.045], clamp);
  const opacity = fadeIn ? interpolate(frame, [0, .32 * fps], [0, 1], clamp) : 1;
  return <AbsoluteFill style={{opacity, overflow: "hidden", background: "#0c171e"}}>
    <img alt="" src={art(image)} style={{width: "100%", height: "100%", objectFit: "cover", transform: "scale(" + scale + ")"}}/>
    <AbsoluteFill style={{background: "linear-gradient(0deg,#071118eb,transparent 45%)"}}/>
    {logo && <img alt="" src={art("game-logo")} style={{position: "absolute", right: 45, top: 28, width: 215, filter: "drop-shadow(0 3px 6px #101820)"}}/>}
    <div style={{position: "absolute", bottom: 125, left: 62, right: 60, borderLeft: "4px solid #efc17c", paddingLeft: 21, font: "44px/1.2 Georgia,serif", color: "#f7ead2"}}>{line}</div>
  </AbsoluteFill>;
}

function Teaser({still}) {
  const {fps} = useVideoConfig();
  return <AbsoluteFill style={{background: "#0c171e"}}>
    <Sequence durationInFrames={5 * fps}><Shot image="after-work" line="У Влада закончилась смена." fadeIn={false} still={still}/></Sequence>
    <Sequence from={4.5 * fps} durationInFrames={5 * fps} premountFor={fps}><Shot image="wave" line="Через дорогу ещё горит свет." still={still}/></Sequence>
    <Sequence from={9 * fps} durationInFrames={5 * fps} premountFor={fps}><Shot image="wrap" line="Давид уже заворачивает заказ." still={still}/></Sequence>
    <Sequence from={13.5 * fps} durationInFrames={4.5 * fps} premountFor={fps}><Shot image="bite" line="Шаурмичка от Давиджана" still={still} logo/></Sequence>
    <Sequence from={2 * fps} durationInFrames={2 * fps}><Html5Audio src="assets/media/door.wav" volume={.36}/></Sequence>
    <Sequence from={10 * fps} durationInFrames={2 * fps}><Html5Audio src="assets/media/wrap.wav" volume={.48}/></Sequence>
    <Sequence from={15 * fps} durationInFrames={2 * fps}><Html5Audio src="assets/media/spark.wav" volume={.32}/></Sequence>
  </AbsoluteFill>;
}

export function mountTeaser(container) {
  const root = createRoot(container);
  root.render(<Player component={Teaser} inputProps={{still: window.matchMedia("(prefers-reduced-motion: reduce)").matches}}
    durationInFrames={540} fps={30} compositionWidth={1280} compositionHeight={720}
    controls autoPlay
    clickToPlay doubleClickToFullscreen style={{width: "100%", height: "100%"}}/>);
  return () => root.unmount();
}
