import { API_BASE as API } from "../config/api";

export const enableAdminPush = async (axiosSecure) => {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) throw new Error("এই browser এ support নেই");
  if ((await Notification.requestPermission()) !== "granted") throw new Error("Notification permission দেওয়া হয়নি");
  const { data } = await axiosSecure.get("/admin/push/key");
  await navigator.serviceWorker.register("/push-sw.js");
  const reg = await navigator.serviceWorker.ready;
  const subscription =
    (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: data.key }));
  await axiosSecure.post("/admin/push/subscribe", { subscription });
};

export const disableAdminPush = async () => {
  const reg = await navigator.serviceWorker?.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  await sub?.unsubscribe();
};

export const enablePush = async () => {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) throw new Error("এই browser এ support নেই");
  if ((await Notification.requestPermission()) !== "granted") throw new Error("Notification permission দেওয়া হয়নি");
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("clientToken")}` };
  const { key } = await (await fetch(`${API}/client/push/key`, { headers })).json();
  await navigator.serviceWorker.register("/push-sw.js");
  const reg = await navigator.serviceWorker.ready;
  const subscription =
    (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
  const res = await fetch(`${API}/client/push/subscribe`, { method: "POST", headers, body: JSON.stringify({ subscription }) });
  if (!res.ok) throw new Error("চালু করা যায়নি");
};

const getSub = async () => {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || Notification.permission !== "granted") return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) || null;
};

// আগে চালু থাকলে নতুন login এর সাথে server এ আবার register করে
export const syncPush = async () => {
  if (!(await getSub())) return false;
  await enablePush();
  return true;
};

export const disablePush = async () => {
  const sub = await getSub();
  await sub?.unsubscribe();
};