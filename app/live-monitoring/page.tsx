// "use client";

// import React, { useCallback, useEffect, useRef, useState } from "react";
// import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
// import { Badge } from "@/components/ui/badge";
// import { Button } from "@/components/ui/button";
// import {
//   Camera,
//   MonitorPlay,
//   ScanLine,
//   ShieldAlert,
//   ShieldCheck,
//   Video,
//   Wifi,
// } from "lucide-react";

// type CameraState = "idle" | "requesting" | "live" | "error";
// type DetectionState = "idle" | "running" | "face-detected" | "motion-detected";

// type Box = {
//   x: number;
//   y: number;
//   width: number;
//   height: number;
// };

// type NativeFaceDetectorInstance = {
//   detect(input: CanvasImageSource): Promise<
//     Array<{
//       boundingBox?: {
//         x: number;
//         y: number;
//         width: number;
//         height: number;
//       };
//     }>
//   >;
// };

// function getCameraErrorMessage(error: unknown) {
//   if (error instanceof DOMException) {
//     if (
//       error.name === "NotAllowedError" ||
//       error.name === "PermissionDeniedError"
//     ) {
//       return "Izin kamera ditolak. Aktifkan akses kamera di browser lalu coba lagi.";
//     }

//     if (
//       error.name === "NotFoundError" ||
//       error.name === "DevicesNotFoundError"
//     ) {
//       return "Kamera tidak ditemukan di perangkat ini.";
//     }

//     if (error.name === "NotReadableError" || error.name === "TrackStartError") {
//       return "Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu lalu coba lagi.";
//     }
//   }

//   return "Kamera tidak dapat diakses. Cek izin browser dan koneksi perangkat.";
// }

// function StatusBadge({
//   cameraState,
//   detectionState,
// }: {
//   cameraState: CameraState;
//   detectionState: DetectionState;
// }) {
//   if (cameraState === "error") {
//     return (
//       <Badge className="border-red-200 bg-red-100 text-red-700">Error</Badge>
//     );
//   }

//   if (cameraState === "requesting") {
//     return (
//       <Badge className="border-blue-200 bg-blue-100 text-blue-700">
//         Requesting Camera
//       </Badge>
//     );
//   }

//   if (cameraState !== "live") {
//     return (
//       <Badge className="border-slate-200 bg-slate-100 text-slate-700">
//         Idle
//       </Badge>
//     );
//   }

//   if (detectionState === "face-detected") {
//     return (
//       <Badge className="border-emerald-200 bg-emerald-100 text-emerald-700">
//         Face Detected
//       </Badge>
//     );
//   }

//   if (detectionState === "motion-detected") {
//     return (
//       <Badge className="border-amber-200 bg-amber-100 text-amber-700">
//         Motion Detected
//       </Badge>
//     );
//   }

//   return (
//     <Badge className="border-emerald-200 bg-emerald-100 text-emerald-700">
//       Live Monitoring
//     </Badge>
//   );
// }

// export default function LiveMonitoringPage() {
//   const videoRef = useRef<HTMLVideoElement | null>(null);
//   const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
//   const hiddenCanvasRef = useRef<HTMLCanvasElement | null>(null);
//   const streamRef = useRef<MediaStream | null>(null);
//   const animationRef = useRef<number | null>(null);
//   const lastFrameRef = useRef<ImageData | null>(null);
//   const faceDetectorRef = useRef<NativeFaceDetectorInstance | null>(null);
//   const detectionBusyRef = useRef(false);
//   const fpsFrameCountRef = useRef(0);
//   const fpsStartTimeRef = useRef(0);

//   const [cameraState, setCameraState] = useState<CameraState>("idle");
//   const [cameraError, setCameraError] = useState<string | null>(null);
//   const [detectionState, setDetectionState] = useState<DetectionState>("idle");
//   const [faceCount, setFaceCount] = useState(0);
//   const [motionLevel, setMotionLevel] = useState(0);
//   const [fps, setFps] = useState(0);
//   const [resolution, setResolution] = useState({ width: 0, height: 0 });
//   const [supportsFaceDetection, setSupportsFaceDetection] = useState(false);

//   const clearOverlay = useCallback(() => {
//     const canvas = overlayCanvasRef.current;
//     const ctx = canvas?.getContext("2d");
//     if (!canvas || !ctx) return;
//     ctx.clearRect(0, 0, canvas.width, canvas.height);
//   }, []);

//   const syncCanvasSize = useCallback(() => {
//     const video = videoRef.current;
//     const canvas = overlayCanvasRef.current;
//     if (!video || !canvas) return;

//     const width = video.clientWidth || video.videoWidth || 1;
//     const height = video.clientHeight || video.videoHeight || 1;

//     if (canvas.width !== width || canvas.height !== height) {
//       canvas.width = width;
//       canvas.height = height;
//     }
//   }, []);

//   const drawBoxes = useCallback(
//     (
//       boxes: Array<Box & { label: string; color: string }>,
//       sourceWidth: number,
//       sourceHeight: number,
//     ) => {
//       const canvas = overlayCanvasRef.current;
//       const video = videoRef.current;
//       const ctx = canvas?.getContext("2d");

//       if (
//         !canvas ||
//         !ctx ||
//         !video ||
//         sourceWidth === 0 ||
//         sourceHeight === 0
//       ) {
//         return;
//       }

//       syncCanvasSize();
//       ctx.clearRect(0, 0, canvas.width, canvas.height);

//       const scaleX = canvas.width / sourceWidth;
//       const scaleY = canvas.height / sourceHeight;

//       boxes.forEach((box) => {
//         const x = box.x * scaleX;
//         const y = box.y * scaleY;
//         const width = box.width * scaleX;
//         const height = box.height * scaleY;

//         ctx.strokeStyle = box.color;
//         ctx.lineWidth = 3;
//         ctx.strokeRect(x, y, width, height);

//         ctx.font = "600 14px sans-serif";
//         const textWidth = ctx.measureText(box.label).width;
//         const labelHeight = 24;
//         const labelY = Math.max(0, y - 28);

//         ctx.fillStyle = box.color;
//         ctx.fillRect(x, labelY, textWidth + 16, labelHeight);

//         ctx.fillStyle = "#ffffff";
//         ctx.fillText(box.label, x + 8, labelY + 16);
//       });
//     },
//     [syncCanvasSize],
//   );

//   const stopCamera = useCallback(() => {
//     if (animationRef.current) {
//       cancelAnimationFrame(animationRef.current);
//       animationRef.current = null;
//     }

//     const stream = streamRef.current;
//     if (stream) {
//       stream.getTracks().forEach((track) => track.stop());
//     }

//     streamRef.current = null;
//     lastFrameRef.current = null;
//     detectionBusyRef.current = false;

//     if (videoRef.current) {
//       videoRef.current.pause();
//       videoRef.current.srcObject = null;
//     }

//     clearOverlay();
//     setCameraState("idle");
//     setDetectionState("idle");
//     setFaceCount(0);
//     setMotionLevel(0);
//     setFps(0);
//     setResolution({ width: 0, height: 0 });
//   }, [clearOverlay]);

//   const detectMotion = useCallback(() => {
//     const video = videoRef.current;
//     const hiddenCanvas = hiddenCanvasRef.current;

//     if (
//       !video ||
//       !hiddenCanvas ||
//       video.videoWidth === 0 ||
//       video.videoHeight === 0
//     ) {
//       return { level: 0, box: null as Box | null, width: 0, height: 0 };
//     }

//     const w = 160;
//     const h = 120;

//     hiddenCanvas.width = w;
//     hiddenCanvas.height = h;

//     const ctx = hiddenCanvas.getContext("2d", { willReadFrequently: true });
//     if (!ctx) {
//       return { level: 0, box: null as Box | null, width: 0, height: 0 };
//     }

//     ctx.drawImage(video, 0, 0, w, h);
//     const currentFrame = ctx.getImageData(0, 0, w, h);

//     if (!lastFrameRef.current) {
//       lastFrameRef.current = currentFrame;
//       return { level: 0, box: null as Box | null, width: w, height: h };
//     }

//     const prev = lastFrameRef.current.data;
//     const curr = currentFrame.data;

//     let changedPixels = 0;
//     let minX = w;
//     let minY = h;
//     let maxX = 0;
//     let maxY = 0;

//     for (let y = 0; y < h; y++) {
//       for (let x = 0; x < w; x++) {
//         const i = (y * w + x) * 4;

//         const diffR = Math.abs(curr[i] - prev[i]);
//         const diffG = Math.abs(curr[i + 1] - prev[i + 1]);
//         const diffB = Math.abs(curr[i + 2] - prev[i + 2]);
//         const diff = (diffR + diffG + diffB) / 3;

//         if (diff > 28) {
//           changedPixels += 1;
//           if (x < minX) minX = x;
//           if (y < minY) minY = y;
//           if (x > maxX) maxX = x;
//           if (y > maxY) maxY = y;
//         }
//       }
//     }

//     lastFrameRef.current = currentFrame;

//     const level = Number(((changedPixels / (w * h)) * 100).toFixed(2));

//     let box: Box | null = null;

//     if (changedPixels > 120 && maxX > minX && maxY > minY) {
//       box = {
//         x: Math.max(0, minX - 4),
//         y: Math.max(0, minY - 4),
//         width: Math.min(w - minX, maxX - minX + 8),
//         height: Math.min(h - minY, maxY - minY + 8),
//       };
//     }

//     return { level, box, width: w, height: h };
//   }, []);

//   const detectFaces = useCallback(async (): Promise<Box[]> => {
//     const detector = faceDetectorRef.current;
//     const video = videoRef.current;

//     if (
//       !detector ||
//       !video ||
//       video.videoWidth === 0 ||
//       video.videoHeight === 0
//     ) {
//       return [];
//     }

//     const results = await detector.detect(video);

//     return results
//       .map((item) => item.boundingBox)
//       .filter(Boolean)
//       .map((box) => ({
//         x: box!.x,
//         y: box!.y,
//         width: box!.width,
//         height: box!.height,
//       }));
//   }, []);

//   const startLoop = useCallback(() => {
//     const loop = async (time: number) => {
//       const video = videoRef.current;

//       if (!video || video.readyState < 2 || cameraState !== "live") {
//         animationRef.current = requestAnimationFrame(loop);
//         return;
//       }

//       if (fpsStartTimeRef.current === 0) {
//         fpsStartTimeRef.current = time;
//       }

//       fpsFrameCountRef.current += 1;
//       const elapsed = time - fpsStartTimeRef.current;

//       if (elapsed >= 1000) {
//         setFps(Math.round((fpsFrameCountRef.current * 1000) / elapsed));
//         fpsFrameCountRef.current = 0;
//         fpsStartTimeRef.current = time;
//       }

//       const motion = detectMotion();
//       setMotionLevel(motion.level);

//       if (!detectionBusyRef.current) {
//         detectionBusyRef.current = true;

//         try {
//           const faces = await detectFaces();
//           setFaceCount(faces.length);

//           if (faces.length > 0) {
//             drawBoxes(
//               faces.map((face, index) => ({
//                 ...face,
//                 label: `Wajah ${index + 1}`,
//                 color: "#22c55e",
//               })),
//               video.videoWidth,
//               video.videoHeight,
//             );
//             setDetectionState("face-detected");
//           } else if (motion.box && motion.level >= 3) {
//             drawBoxes(
//               [
//                 {
//                   ...motion.box,
//                   label: `Gerakan ${motion.level}%`,
//                   color: "#f59e0b",
//                 },
//               ],
//               motion.width,
//               motion.height,
//             );
//             setDetectionState("motion-detected");
//           } else {
//             clearOverlay();
//             setDetectionState("running");
//           }
//         } catch {
//           if (motion.box && motion.level >= 3) {
//             drawBoxes(
//               [
//                 {
//                   ...motion.box,
//                   label: `Gerakan ${motion.level}%`,
//                   color: "#f59e0b",
//                 },
//               ],
//               motion.width,
//               motion.height,
//             );
//             setDetectionState("motion-detected");
//           } else {
//             clearOverlay();
//             setDetectionState("running");
//           }
//         } finally {
//           detectionBusyRef.current = false;
//         }
//       }

//       animationRef.current = requestAnimationFrame(loop);
//     };

//     animationRef.current = requestAnimationFrame(loop);
//   }, [cameraState, clearOverlay, detectFaces, detectMotion, drawBoxes]);

//   const startCamera = useCallback(async () => {
//     try {
//       setCameraState("requesting");
//       setCameraError(null);
//       setDetectionState("idle");

//       const stream = await navigator.mediaDevices.getUserMedia({
//         audio: false,
//         video: {
//           facingMode: "user",
//           width: { ideal: 1280 },
//           height: { ideal: 720 },
//         },
//       });

//       streamRef.current = stream;

//       const video = videoRef.current;
//       if (!video) {
//         throw new Error("Video element tidak ditemukan.");
//       }

//       video.srcObject = stream;
//       video.muted = true;
//       video.playsInline = true;
//       await video.play();

//       const track = stream.getVideoTracks()[0];
//       const settings = track?.getSettings();

//       setResolution({
//         width: settings?.width || video.videoWidth || 0,
//         height: settings?.height || video.videoHeight || 0,
//       });

//       setCameraState("live");
//       setDetectionState("running");
//       startLoop();
//     } catch (error) {
//       setCameraState("error");
//       setCameraError(getCameraErrorMessage(error));
//     }
//   }, [startLoop]);

//   useEffect(() => {
//     const FaceDetectorCtor = (
//       window as Window & {
//         FaceDetector?: new (options?: {
//           fastMode?: boolean;
//           maxDetectedFaces?: number;
//         }) => NativeFaceDetectorInstance;
//       }
//     ).FaceDetector;

//     if (typeof FaceDetectorCtor === "function") {
//       faceDetectorRef.current = new FaceDetectorCtor({
//         fastMode: true,
//         maxDetectedFaces: 10,
//       });
//       setSupportsFaceDetection(true);
//     } else {
//       faceDetectorRef.current = null;
//       setSupportsFaceDetection(false);
//     }
//   }, []);

//   useEffect(() => {
//     void startCamera();

//     return () => {
//       stopCamera();
//     };
//   }, [startCamera, stopCamera]);

//   const areaStatus =
//     cameraState !== "live"
//       ? "OFFLINE"
//       : faceCount > 0
//         ? "WAJAH TERDETEKSI"
//         : motionLevel >= 3
//           ? "GERAKAN TERDETEKSI"
//           : "MONITORING";

//   const areaTone =
//     cameraState !== "live"
//       ? "text-slate-600"
//       : faceCount > 0
//         ? "text-emerald-600"
//         : motionLevel >= 3
//           ? "text-amber-600"
//           : "text-blue-600";

//   return (
//     <div className="min-h-screen bg-slate-50 p-6 md:p-8">
//       <div className="mx-auto max-w-7xl space-y-6">
//         <div className="flex flex-col gap-4 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200 md:flex-row md:items-center md:justify-between">
//           <div>
//             <div className="mb-2 flex items-center gap-2 text-sm text-slate-500">
//               <MonitorPlay className="h-4 w-4" />
//               Smart Safety Monitoring / Live Monitor
//             </div>
//             <h1 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
//               Live Monitoring
//             </h1>
//             <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
//               Kamera laptop aktif, dengan kotak deteksi wajah dan area gerakan
//               secara real-time.
//             </p>
//           </div>

//           <div className="flex flex-wrap items-center gap-3">
//             <StatusBadge
//               cameraState={cameraState}
//               detectionState={detectionState}
//             />
//             <Button
//               onClick={() => {
//                 if (cameraState === "live") {
//                   stopCamera();
//                 } else {
//                   void startCamera();
//                 }
//               }}
//               className="rounded-xl"
//             >
//               <Camera className="mr-2 h-4 w-4" />
//               {cameraState === "live" ? "Stop Camera" : "Start Camera"}
//             </Button>
//           </div>
//         </div>

//         <div className="grid gap-6 xl:grid-cols-[1.5fr_0.5fr]">
//           <Card className="overflow-hidden rounded-3xl border-slate-200 shadow-sm">
//             <CardHeader className="border-b border-slate-100 bg-white">
//               <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
//                 <div>
//                   <CardTitle className="text-lg">Live Monitor View</CardTitle>
//                   <p className="mt-1 text-sm text-slate-500">
//                     Kotak hijau untuk wajah, kotak kuning untuk area gerakan.
//                   </p>
//                 </div>

//                 <div className="flex items-center gap-2">
//                   <Badge variant="outline" className="rounded-full">
//                     Local Camera
//                   </Badge>
//                   <Badge variant="outline" className="rounded-full">
//                     {resolution.width} × {resolution.height}
//                   </Badge>
//                 </div>
//               </div>
//             </CardHeader>

//             <CardContent className="p-4 md:p-5">
//               <div className="relative aspect-video overflow-hidden rounded-2xl bg-slate-950">
//                 <video
//                   ref={videoRef}
//                   className="absolute inset-0 h-full w-full object-cover"
//                   autoPlay
//                   muted
//                   playsInline
//                 />

//                 <canvas
//                   ref={overlayCanvasRef}
//                   className="pointer-events-none absolute inset-0 h-full w-full"
//                 />

//                 <canvas ref={hiddenCanvasRef} className="hidden" />

//                 <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-black/45 px-3 py-1.5 text-xs text-white backdrop-blur">
//                   <Wifi className="h-3.5 w-3.5" />
//                   {cameraState === "live"
//                     ? "Camera Connected"
//                     : "Camera Offline"}
//                 </div>

//                 <div className="absolute right-4 top-4 rounded-full bg-black/45 px-3 py-1.5 text-xs text-white backdrop-blur">
//                   <ScanLine className="mr-2 inline h-3.5 w-3.5" />
//                   {supportsFaceDetection ? "Face + Motion" : "Motion Only"}
//                 </div>

//                 {cameraState === "error" && (
//                   <div className="absolute inset-0 flex items-center justify-center bg-black/50 p-6">
//                     <div className="max-w-md rounded-2xl bg-white p-5 text-center shadow-xl">
//                       <div className="mb-2 text-lg font-semibold text-slate-900">
//                         Kamera gagal dibuka
//                       </div>
//                       <p className="text-sm text-slate-600">{cameraError}</p>
//                     </div>
//                   </div>
//                 )}

//                 {cameraState !== "live" && cameraState !== "error" && (
//                   <div className="absolute inset-0 flex items-center justify-center">
//                     <div className="rounded-2xl border border-white/10 bg-white/5 px-6 py-5 text-center text-white backdrop-blur-sm">
//                       <Video className="mx-auto mb-3 h-8 w-8" />
//                       <div className="text-sm font-medium">
//                         Menunggu kamera aktif
//                       </div>
//                     </div>
//                   </div>
//                 )}
//               </div>
//             </CardContent>
//           </Card>

//           <div className="space-y-6">
//             <Card className="rounded-3xl border-slate-200 shadow-sm">
//               <CardHeader>
//                 <CardTitle className="text-base">Status Area</CardTitle>
//               </CardHeader>
//               <CardContent className="space-y-3">
//                 <div className={`text-2xl font-semibold ${areaTone}`}>
//                   {areaStatus}
//                 </div>
//                 <p className="text-sm text-slate-500">
//                   {faceCount > 0
//                     ? `${faceCount} wajah terdeteksi.`
//                     : motionLevel >= 3
//                       ? `Area gerakan terdeteksi dengan level ${motionLevel}%.`
//                       : "Belum ada wajah atau gerakan dominan yang terdeteksi."}
//                 </p>
//               </CardContent>
//             </Card>

//             <Card className="rounded-3xl border-slate-200 shadow-sm">
//               <CardHeader>
//                 <CardTitle className="text-base">Detection Summary</CardTitle>
//               </CardHeader>
//               <CardContent className="space-y-4">
//                 <div className="rounded-2xl bg-slate-50 p-4">
//                   <div className="text-xs text-slate-500">Wajah</div>
//                   <div className="mt-1 text-xl font-semibold">{faceCount}</div>
//                 </div>

//                 <div className="rounded-2xl bg-slate-50 p-4">
//                   <div className="text-xs text-slate-500">Gerakan</div>
//                   <div className="mt-1 text-xl font-semibold">
//                     {motionLevel}%
//                   </div>
//                 </div>

//                 <div className="rounded-2xl bg-slate-50 p-4">
//                   <div className="text-xs text-slate-500">FPS</div>
//                   <div className="mt-1 text-xl font-semibold">{fps}</div>
//                 </div>

//                 <div className="rounded-2xl bg-slate-50 p-4">
//                   <div className="flex items-center gap-2 text-xs text-slate-500">
//                     {faceCount > 0 ? (
//                       <ShieldCheck className="h-4 w-4" />
//                     ) : (
//                       <ShieldAlert className="h-4 w-4" />
//                     )}
//                     Engine
//                   </div>
//                   <div className="mt-1 text-sm font-medium text-slate-900">
//                     {supportsFaceDetection
//                       ? "Face detection + motion region box"
//                       : "Motion region box only"}
//                   </div>
//                 </div>
//               </CardContent>
//             </Card>
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// }
