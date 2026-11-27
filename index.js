const {onCall, HttpsError} = require("firebase-functions/v2/https");
const {initializeApp} = require("firebase-admin/app");
const {getAuth} = require("firebase-admin/auth");
const {getFirestore, FieldValue} = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();

exports.adminCreateAccount = onCall({region:"us-central1"}, async (request) => {
  if (!request.auth || request.auth.token.admin !== true) {
    throw new HttpsError("permission-denied", "শুধু Main Admin অ্যাকাউন্ট তৈরি করতে পারবেন।");
  }
  const {name,email,password,role,teacherId=""} = request.data || {};
  if (!name || !email || !password || !["teacher","student"].includes(role)) {
    throw new HttpsError("invalid-argument", "নাম, ইমেইল, পাসওয়ার্ড এবং সঠিক role দিন।");
  }
  if (String(password).length < 6) throw new HttpsError("invalid-argument","পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।");
  if (role === "student" && teacherId) {
    const t = await db.collection("users").doc(teacherId).get();
    if (!t.exists || t.data().role !== "teacher" || t.data().status !== "active") {
      throw new HttpsError("invalid-argument","Teacher UID সঠিক নয় বা Teacher সক্রিয় নন।");
    }
  }
  let user;
  try {
    user = await getAuth().createUser({email:String(email).trim(),password:String(password),displayName:String(name).trim()});
    await db.collection("users").doc(user.uid).set({
      name:String(name).trim(),email:String(email).trim(),role,status:"active",
      teacherId: role === "student" ? String(teacherId || "") : "",
      createdAt:FieldValue.serverTimestamp(),createdBy:request.auth.uid
    });
    return {uid:user.uid,message:"অ্যাকাউন্ট তৈরি হয়েছে"};
  } catch (e) {
    if (user) await getAuth().deleteUser(user.uid).catch(()=>{});
    throw new HttpsError("internal", e.message || "অ্যাকাউন্ট তৈরি করা যায়নি");
  }
});