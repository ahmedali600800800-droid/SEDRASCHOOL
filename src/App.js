import React, { useState, useEffect } from "react";
import { initializeApp } from "firebase/app";
import {
  getAuth,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
  createUserWithEmailAndPassword,
  signInAnonymously,
} from "firebase/auth";
import {
  getFirestore,
  collection,
  query,
  onSnapshot,
  doc,
  setDoc,
  where,
  deleteDoc,
  updateDoc,
  getDocs,
} from "firebase/firestore";
import {
  LogIn,
  LogOut,
  RefreshCcw,
  Plus,
  User,
  Book,
  Calendar,
  Timer,
  Trash2,
  Check,
  X,
  Eye,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { v4 as uuidv4 } from "uuid";

// تهيئة Firebase
// الكود أدناه يتيح لك تشغيل التطبيق في بيئة Canvas أو في بيئة محلية.
// إذا كنت تعمل محليًا، ستحتاج إلى استبدال المحتوى الفارغ أدناه بإعدادات مشروع Firebase الخاص بك.
// للحصول على الإعدادات: اذهب إلى Firebase Console -> Project Settings -> Your apps
// والصق الكائن بالكامل هنا.
const appId = typeof __app_id !== "undefined" ? __app_id : "default-app-id";

const localFirebaseConfig = {
  apiKey: "AIzaSyAU-1D1xJ2sZKpwaVROItTnVmYrA50oLUk",
  authDomain: "sedraschool.firebaseapp.com",
  projectId: "sedraschool",
  storageBucket: "sedraschool.firebasestorage.app",
  messagingSenderId: "381450276309",
  appId: "1:381450276309:web:83b71cbc6676c3e994815c",
  measurementId: "G-GTNBQNH1X7",
};

const firebaseConfig =
  typeof __firebase_config !== "undefined"
    ? JSON.parse(__firebase_config)
    : localFirebaseConfig;
const initialAuthToken =
  typeof __initial_auth_token !== "undefined" ? __initial_auth_token : null;

// تهيئة Firebase
let app, db, auth;
if (Object.keys(firebaseConfig).length > 0) {
  app = initializeApp(firebaseConfig);
  db = getFirestore(app);
  auth = getAuth(app);
} else {
  console.error(
    "Firebase configuration is missing. Please provide a valid config."
  );
}

// واجهة المستخدم الرئيسية
const TeacherAdminApp = () => {
  // حالة المستخدم الحالي (المسجل دخوله)
  const [currentUser, setCurrentUser] = useState(null);
  const [userRole, setUserRole] = useState(null); // 'admin' or 'teacher'

  // حالات شاشة تسجيل الدخول
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [alertMessage, setAlertMessage] = useState("");
  const [isAlertOpen, setIsAlertOpen] = useState(false);

  // حالات لوحة تحكم المشرف
  const [adminTeachers, setAdminTeachers] = useState([]);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [selectedTeacherForReport, setSelectedTeacherForReport] =
    useState(null);
  const [teacherMonthlyReport, setTeacherMonthlyReport] = useState({});
  const [newTeacherEmail, setNewTeacherEmail] = useState("");
  const [newTeacherPassword, setNewTeacherPassword] = useState("");
  const [newTeacherName, setNewTeacherName] = useState("");
  const [isCreatingUser, setIsCreatingUser] = useState(false);

  // حالات لوحة تحكم المعلم
  const [teacherSessions, setTeacherSessions] = useState([]);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [isAddSessionModalOpen, setIsAddSessionModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [sessionToDelete, setSessionToDelete] = useState(null);
  const [newStudentName, setNewStudentName] = useState("");
  const [newSessionCourse, setNewSessionCourse] = useState("");
  const [newSessionDay, setNewSessionDay] = useState("0"); // الأحد
  const [newSessionTime, setNewSessionTime] = useState("18:00");
  const [newSessionDuration, setNewSessionDuration] = useState(60);

  // معرف المشرف (هنا نستخدم معرف ثابت للتجربة)
  // في بيئة حقيقية، يمكنك تخزين هذه المعلومات في قاعدة البيانات
  const ADMIN_EMAIL = "admin@sedra.com";

  // تأثير لمراقبة حالة المصادقة
  useEffect(() => {
    if (!auth) {
      setIsLoading(false);
      return;
    }

    const initAuth = async () => {
      try {
        if (initialAuthToken) {
          await signInWithCustomToken(auth, initialAuthToken);
        } else {
          // If no custom token, sign in anonymously for Canvas environment
          await signInAnonymously(auth);
        }
      } catch (error) {
        console.error("Error signing in:", error);
      }
    };
    initAuth();

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      setIsLoading(false);
      if (user) {
        if (user.email === ADMIN_EMAIL) {
          setUserRole("admin");
        } else {
          setUserRole("teacher");
        }
      } else {
        setUserRole(null);
      }
    });
    return () => unsubscribe();
  }, []);

  // تأثير لتحميل بيانات المعلمين للمشرف
  useEffect(() => {
    if (userRole === "admin" && currentUser && db) {
      const q = query(
        collection(db, `/artifacts/${appId}/public/data/teachers`)
      );
      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const teachersList = snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
          }));
          setAdminTeachers(teachersList);
        },
        (error) => {
          console.error("Error fetching teachers for admin:", error);
        }
      );
      return () => unsubscribe();
    }
  }, [userRole, currentUser, db, appId]);

  // تأثير لتحميل بيانات الجلسات للمعلم
  useEffect(() => {
    if (userRole === "teacher" && currentUser && db) {
      const q = query(
        collection(db, `/artifacts/${appId}/public/data/sessions`),
        where("teacherId", "==", currentUser.uid)
      );
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const sessionsList = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        setTeacherSessions(sessionsList);
      });
      return () => unsubscribe();
    }
  }, [userRole, currentUser, db, appId]);

  // دالة تسجيل الدخول
  const handleLogin = async () => {
    try {
      await signInWithEmailAndPassword(auth, email, password);
      showAlert("تم تسجيل الدخول بنجاح!");
    } catch (error) {
      console.error("Login Error:", error);
      showAlert("فشل تسجيل الدخول. تأكد من البريد الإلكتروني وكلمة المرور.");
    }
  };

  // دالة تسجيل الخروج
  const handleLogout = async () => {
    try {
      await signOut(auth);
      showAlert("تم تسجيل الخروج بنجاح.");
    } catch (error) {
      console.error("Logout Error:", error);
      showAlert("حدث خطأ أثناء تسجيل الخروج.");
    }
  };

  // دالة إنشاء معلم جديد (للمشرف فقط)
  const handleCreateTeacher = async () => {
    if (!newTeacherEmail || !newTeacherPassword || !newTeacherName) {
      showAlert("الرجاء تعبئة جميع الحقول لإنشاء حساب المعلم.");
      return;
    }
    setIsCreatingUser(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        newTeacherEmail,
        newTeacherPassword
      );
      const user = userCredential.user;
      await setDoc(
        doc(db, `/artifacts/${appId}/public/data/teachers`, user.uid),
        {
          name: newTeacherName,
          email: newTeacherEmail,
          createdAt: new Date().toISOString(),
        }
      );
      showAlert("تم إنشاء حساب المعلم بنجاح!");
      setNewTeacherEmail("");
      setNewTeacherPassword("");
      setNewTeacherName("");
    } catch (error) {
      console.error("Error creating new teacher:", error);
      showAlert(`فشل إنشاء الحساب: ${error.message}`);
    } finally {
      setIsCreatingUser(false);
    }
  };

  // دالة عرض التنبيهات
  const showAlert = (message) => {
    setAlertMessage(message);
    setIsAlertOpen(true);
  };
  const closeAlertModal = () => {
    setIsAlertOpen(false);
    setAlertMessage("");
  };

  // دالة لإظهار تقرير المعلم للمشرف
  const handleViewTeacherReport = async (teacherId, teacherName) => {
    setSelectedTeacherForReport({ id: teacherId, name: teacherName });
    // Fetch all sessions for the selected teacher
    const q = query(
      collection(db, `/artifacts/${appId}/public/data/sessions`),
      where("teacherId", "==", teacherId)
    );
    const querySnapshot = await getDocs(q);
    const sessionsList = querySnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    // حساب إجمالي الساعات لكل شهر
    const monthlyReport = sessionsList.reduce((acc, session) => {
      const sessionDate = new Date(session.date);
      const yearMonth = `${sessionDate.getFullYear()}-${(
        sessionDate.getMonth() + 1
      )
        .toString()
        .padStart(2, "0")}`;
      if (!acc[yearMonth]) {
        acc[yearMonth] = { totalHours: 0, sessions: [] };
      }
      if (session.status === "attended") {
        acc[yearMonth].totalHours += session.duration / 60;
      }
      acc[yearMonth].sessions.push(session);
      return acc;
    }, {});

    // تحويل الكائن إلى مصفوفة للسهولة في العرض
    const sortedMonthlyReport = Object.keys(monthlyReport)
      .sort((a, b) => new Date(b) - new Date(a))
      .map((key) => ({
        month: key,
        data: monthlyReport[key],
      }));

    setTeacherMonthlyReport(sortedMonthlyReport);
    setIsReportModalOpen(true);
  };

  // دالة لإضافة جلسة (للمعلم فقط)
  const generateRecurringSchedule = (
    studentName,
    course,
    dayOfWeek,
    startTime,
    duration
  ) => {
    const newSessions = [];
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    const firstDayOfMonth = new Date(currentYear, currentMonth, 1);
    const dayOfWeekOfFirstDay = firstDayOfMonth.getDay();

    let day = dayOfWeek - dayOfWeekOfFirstDay;
    if (day < 0) day += 7;

    while (day < new Date(currentYear, currentMonth + 1, 0).getDate()) {
      const newDate = new Date(currentYear, currentMonth, day + 1);
      const newSession = {
        id: uuidv4(),
        studentName,
        course,
        teacherId: currentUser.uid,
        date: `${newDate.getFullYear()}-${(newDate.getMonth() + 1)
          .toString()
          .padStart(2, "0")}-${newDate.getDate().toString().padStart(2, "0")}`,
        time: startTime,
        duration,
        status: "upcoming",
      };
      newSessions.push(newSession);
      day += 7;
    }

    return newSessions;
  };

  const handleAddSession = async () => {
    if (
      !newStudentName ||
      !newSessionCourse ||
      !newSessionTime ||
      newSessionDuration < 1
    ) {
      showAlert("الرجاء إدخال جميع الحقول.");
      return;
    }

    const newStudentRef = doc(
      collection(db, `/artifacts/${appId}/public/data/students`)
    );
    await setDoc(newStudentRef, {
      name: newStudentName,
      course: newSessionCourse,
      teacherId: currentUser.uid,
    });

    const sessionsToAdd = generateRecurringSchedule(
      newStudentName,
      newSessionCourse,
      parseInt(newSessionDay, 10),
      newSessionTime,
      parseInt(newSessionDuration, 10)
    );

    for (const session of sessionsToAdd) {
      await setDoc(
        doc(db, `/artifacts/${appId}/public/data/sessions`, session.id),
        session
      );
    }

    setIsAddSessionModalOpen(false);
    showAlert("تم إضافة الطالب والجلسات بنجاح!");
  };

  const handleUpdateSessionStatus = async (sessionId, status) => {
    try {
      const sessionRef = doc(
        db,
        `/artifacts/${appId}/public/data/sessions`,
        sessionId
      );
      await updateDoc(sessionRef, { status: status });
      showAlert(
        `تم تحديث حالة الجلسة إلى: ${status === "attended" ? "حضر" : "غائب"}`
      );
    } catch (e) {
      console.error("Error updating session status:", e);
      showAlert("حدث خطأ أثناء تحديث حالة الجلسة.");
    }
  };

  const handleDeleteSession = (sessionId) => {
    setSessionToDelete(sessionId);
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    try {
      if (sessionToDelete) {
        await deleteDoc(
          doc(db, `/artifacts/${appId}/public/data/sessions`, sessionToDelete)
        );
        showAlert("تم حذف الجلسة بنجاح.");
      }
    } catch (e) {
      console.error("Error deleting session:", e);
      showAlert("حدث خطأ أثناء حذف الجلسة.");
    } finally {
      setSessionToDelete(null);
      setIsDeleteModalOpen(false);
    }
  };

  const cancelDelete = () => {
    setSessionToDelete(null);
    setIsDeleteModalOpen(false);
  };

  // دوال التنقل بين الأشهر في لوحة تحكم المعلم
  const handlePrevMonth = () => {
    setCurrentDate((prevDate) => {
      const newDate = new Date(prevDate);
      newDate.setMonth(newDate.getMonth() - 1);
      return newDate;
    });
  };

  const handleNextMonth = () => {
    setCurrentDate((prevDate) => {
      const newDate = new Date(prevDate);
      newDate.setMonth(newDate.getMonth() + 1);
      return newDate;
    });
  };

  // دالة لعرض الجلسات
  const renderSessions = (sessionsToRender) => (
    <ul className="space-y-4">
      {sessionsToRender.map((session) => (
        <li
          key={session.id}
          className="bg-white rounded-2xl shadow-md p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center transform hover:scale-105 transition-transform duration-300 ease-in-out"
        >
          <div className="mb-3 sm:mb-0">
            <p className="font-bold text-lg text-gray-800 flex items-center">
              <User className="w-5 h-5 ml-2 text-blue-500" />
              الطالب: {session.studentName}
            </p>
            <p className="text-gray-600 text-sm mt-1 flex items-center">
              <Book className="w-4 h-4 ml-2 text-green-500" />
              الدورة: {session.course}
            </p>
            <p className="text-gray-600 text-sm mt-1 flex items-center">
              <Calendar className="w-4 h-4 ml-2 text-purple-500" />
              التاريخ: {session.date}
            </p>
            <p className="text-gray-600 text-sm mt-1 flex items-center">
              <Timer className="w-4 h-4 ml-2 text-red-500" />
              الوقت: {session.time}
            </p>
            <p className="text-sm font-semibold mt-2 flex items-center">
              الحالة:
              <span
                className={`mr-1 px-2 py-1 rounded-full text-xs font-bold ${
                  session.status === "attended"
                    ? "bg-green-100 text-green-700"
                    : session.status === "absent"
                    ? "bg-red-100 text-red-700"
                    : "bg-gray-100 text-gray-700"
                }`}
              >
                {session.status === "attended"
                  ? "حضر"
                  : session.status === "absent"
                  ? "غائب"
                  : "قادم"}
              </span>
            </p>
          </div>
          {session.status === "upcoming" && (
            <div className="flex space-x-2 space-x-reverse mt-4 sm:mt-0">
              <button
                onClick={() =>
                  handleUpdateSessionStatus(session.id, "attended")
                }
                className="p-2 bg-green-500 text-white rounded-full hover:bg-green-600 transition-colors shadow-md"
              >
                <Check className="w-5 h-5" />
              </button>
              <button
                onClick={() => handleUpdateSessionStatus(session.id, "absent")}
                className="p-2 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors shadow-md"
              >
                <X className="w-5 h-5" />
              </button>
              <button
                onClick={() => handleDeleteSession(session.id)}
                className="p-2 bg-gray-500 text-white rounded-full hover:bg-gray-600 transition-colors shadow-md"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-screen bg-gray-50">
        <RefreshCcw className="w-12 h-12 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!db) {
    return (
      <div className="flex justify-center items-center h-screen bg-gray-100 p-4">
        <div className="bg-white rounded-xl shadow-lg p-8 w-full max-w-md text-center border-t-4 border-red-500">
          <p className="text-red-500 font-bold text-xl mb-4">
            خطأ في إعدادات Firebase
          </p>
          <p className="text-gray-700">
            الرجاء إدخال إعدادات مشروع Firebase في ملف الكود.
          </p>
        </div>
      </div>
    );
  }

  // شاشة تسجيل الدخول
  if (!currentUser) {
    return (
      <div className="flex justify-center items-center min-h-screen bg-gradient-to-br from-blue-100 to-white">
        <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md text-center border-t-4 border-blue-600">
          <h2 className="text-3xl font-extrabold text-gray-800 mb-6">
            مرحباً بك في مدرسة سدرة
          </h2>
          <div className="space-y-4">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="البريد الإلكتروني"
              className="w-full p-4 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-right transition-colors"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="كلمة المرور"
              className="w-full p-4 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-right transition-colors"
            />
          </div>
          <button
            onClick={handleLogin}
            className="w-full mt-6 py-4 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors duration-300 shadow-lg flex items-center justify-center font-bold text-lg"
          >
            <LogIn className="w-6 h-6 ml-2" />
            تسجيل الدخول
          </button>
        </div>
      </div>
    );
  }

  // لوحة تحكم المشرف
  if (userRole === "admin") {
    return (
      <div className="bg-gray-50 min-h-screen p-4 sm:p-8 font-sans">
        <div className="max-w-4xl mx-auto">
          <header className="flex justify-between items-center mb-8 pb-4 border-b-2 border-gray-200">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-blue-800">
              لوحة تحكم المشرف
            </h1>
            <button
              onClick={handleLogout}
              className="flex items-center px-5 py-2 bg-red-500 text-white rounded-xl hover:bg-red-600 transition-colors shadow-md"
            >
              <LogOut className="w-5 h-5 ml-2" />
              خروج
            </button>
          </header>

          <div className="bg-white rounded-2xl shadow-xl p-6 mb-8 border-t-4 border-green-500">
            <h2 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
              <Plus className="w-6 h-6 ml-2 text-green-500" />
              إنشاء حساب معلم جديد
            </h2>
            <div className="space-y-4">
              <input
                type="text"
                value={newTeacherName}
                onChange={(e) => setNewTeacherName(e.target.value)}
                placeholder="اسم المعلم"
                className="w-full p-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-right transition-colors"
              />
              <input
                type="email"
                value={newTeacherEmail}
                onChange={(e) => setNewTeacherEmail(e.target.value)}
                placeholder="البريد الإلكتروني"
                className="w-full p-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-right transition-colors"
              />
              <input
                type="password"
                value={newTeacherPassword}
                onChange={(e) => setNewTeacherPassword(e.target.value)}
                placeholder="كلمة المرور"
                className="w-full p-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-right transition-colors"
              />
              <button
                onClick={handleCreateTeacher}
                disabled={isCreatingUser}
                className="w-full py-3 bg-green-600 text-white rounded-xl hover:bg-green-700 transition-colors duration-300 shadow-lg flex items-center justify-center font-bold"
              >
                {isCreatingUser ? (
                  <>
                    <RefreshCcw className="w-5 h-5 animate-spin ml-2" />
                    جاري الإنشاء...
                  </>
                ) : (
                  <>
                    <Plus className="w-5 h-5 ml-2" />
                    إنشاء حساب
                  </>
                )}
              </button>
            </div>
          </div>

          <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
            <User className="w-6 h-6 ml-2 text-blue-500" />
            قائمة المعلمين
          </h2>
          {adminTeachers.length === 0 ? (
            <div className="text-center text-gray-500 py-10 bg-white rounded-2xl shadow-lg">
              <p className="text-lg">لا يوجد معلمين مسجلين.</p>
            </div>
          ) : (
            <ul className="space-y-4">
              {adminTeachers.map((teacher) => (
                <li
                  key={teacher.id}
                  className="bg-white rounded-2xl shadow-md p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center transform hover:scale-105 transition-transform duration-300 ease-in-out"
                >
                  <div className="mb-3 sm:mb-0">
                    <p className="font-bold text-lg text-gray-800 flex items-center">
                      <User className="w-5 h-5 ml-2 text-blue-500" />
                      {teacher.name}
                    </p>
                    <p className="text-gray-600 text-sm mt-1 flex items-center">
                      <Book className="w-4 h-4 ml-2 text-green-500" />
                      {teacher.email}
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      handleViewTeacherReport(teacher.id, teacher.name)
                    }
                    className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors shadow-md font-medium text-sm"
                  >
                    <Eye className="w-5 h-5 ml-2" />
                    مشاهدة التقرير
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {/* نافذة التنبيه */}
        {isAlertOpen && (
          <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-sm mx-auto text-center border-t-4 border-blue-500">
              <p className="mb-4 text-gray-800 text-lg">{alertMessage}</p>
              <button
                onClick={closeAlertModal}
                className="px-6 py-2 bg-blue-600 rounded-xl text-white hover:bg-blue-700 transition-colors font-medium"
              >
                حسناً
              </button>
            </div>
          </div>
        )}
        {/* نافذة تقرير المعلم للمشرف */}
        {isReportModalOpen && (
          <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-2xl mx-auto max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-4 pb-2 border-b">
                <h3 className="text-xl font-bold text-gray-800 flex items-center">
                  <Eye className="w-6 h-6 ml-2 text-blue-500" />
                  تقرير: {selectedTeacherForReport?.name}
                </h3>
                <button
                  onClick={() => setIsReportModalOpen(false)}
                  className="text-gray-500 hover:text-gray-700 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
              {teacherMonthlyReport.length > 0 ? (
                teacherMonthlyReport.map((report) => (
                  <div key={report.month} className="mb-8">
                    <div className="bg-blue-50 rounded-xl p-4 mb-4 shadow-sm flex justify-between items-center">
                      <h4 className="text-lg font-bold text-blue-800">
                        شهر{" "}
                        {new Date(report.month).toLocaleString("ar-EG", {
                          month: "long",
                          year: "numeric",
                        })}
                      </h4>
                      <p className="font-extrabold text-2xl text-blue-600">
                        {report.data.totalHours.toFixed(2)} ساعة
                      </p>
                    </div>
                    {report.data.sessions.length > 0 ? (
                      renderSessions(
                        report.data.sessions.sort(
                          (a, b) => new Date(a.date) - new Date(b.date)
                        )
                      )
                    ) : (
                      <div className="text-center text-gray-500 py-4 bg-gray-50 rounded-xl">
                        لا توجد جلسات في هذا الشهر.
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <div className="text-center text-gray-500 py-10 bg-gray-50 rounded-xl">
                  <p className="text-lg">لا توجد جلسات لهذا المعلم.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // لوحة تحكم المعلم
  if (userRole === "teacher") {
    // تصفية الجلسات حسب الشهر الحالي
    const currentMonthSessions = teacherSessions.filter((s) => {
      const sessionDate = new Date(s.date);
      return (
        sessionDate.getFullYear() === currentDate.getFullYear() &&
        sessionDate.getMonth() === currentDate.getMonth()
      );
    });

    const upcomingSessions = currentMonthSessions
      .filter((s) => s.status === "upcoming")
      .sort((a, b) => new Date(a.date) - new Date(b.date));
    const pastSessions = currentMonthSessions
      .filter((s) => s.status !== "upcoming")
      .sort((a, b) => new Date(b.date) - new Date(a.date));

    // حساب إجمالي الساعات والحالة للشهر الحالي
    const totalHours = (
      currentMonthSessions
        .filter((s) => s.status === "attended")
        .reduce((sum, s) => sum + s.duration, 0) / 60
    ).toFixed(2);
    const attendedCount = currentMonthSessions.filter(
      (s) => s.status === "attended"
    ).length;
    const absentCount = currentMonthSessions.filter(
      (s) => s.status === "absent"
    ).length;

    return (
      <div className="bg-gray-50 min-h-screen p-4 sm:p-8 font-sans">
        <div className="max-w-4xl mx-auto">
          <header className="flex justify-between items-center mb-8 pb-4 border-b-2 border-gray-200">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-blue-800">
              مرحباً، معلم!
            </h1>
            <button
              onClick={handleLogout}
              className="flex items-center px-5 py-2 bg-red-500 text-white rounded-xl hover:bg-red-600 transition-colors shadow-md"
            >
              <LogOut className="w-5 h-5 ml-2" />
              خروج
            </button>
          </header>

          {/* قسم اختيار الشهر والتقرير الشهري */}
          <div className="bg-white rounded-2xl shadow-xl p-6 mb-8 border-t-4 border-purple-500">
            <div className="flex justify-between items-center mb-4">
              <button
                onClick={handlePrevMonth}
                className="p-2 rounded-full hover:bg-gray-200 transition-colors"
              >
                <ChevronRight className="w-6 h-6 text-gray-600" />
              </button>
              <h2 className="text-xl font-bold text-gray-800">
                تقرير شهر{" "}
                {currentDate.toLocaleString("ar-EG", {
                  month: "long",
                  year: "numeric",
                })}
              </h2>
              <button
                onClick={handleNextMonth}
                className="p-2 rounded-full hover:bg-gray-200 transition-colors"
              >
                <ChevronLeft className="w-6 h-6 text-gray-600" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-white">
              <div className="bg-blue-600 rounded-xl p-4 text-center shadow-lg">
                <p className="text-sm font-medium mb-1">إجمالي الساعات</p>
                <p className="text-3xl font-extrabold">{totalHours}</p>
              </div>
              <div className="bg-green-600 rounded-xl p-4 text-center shadow-lg">
                <p className="text-sm font-medium mb-1">الجلسات الحاضرة</p>
                <p className="text-3xl font-extrabold">{attendedCount}</p>
              </div>
              <div className="bg-red-600 rounded-xl p-4 text-center shadow-lg">
                <p className="text-sm font-medium mb-1">الجلسات الغائبة</p>
                <p className="text-3xl font-extrabold">{absentCount}</p>
              </div>
            </div>
          </div>

          <div className="flex justify-between items-center mb-4">
            <h2 className="text-2xl font-bold text-gray-800 flex items-center">
              <Calendar className="w-6 h-6 ml-2 text-blue-500" />
              الجلسات القادمة لهذا الشهر
            </h2>
            <button
              onClick={() => setIsAddSessionModalOpen(true)}
              className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors shadow-md"
            >
              <Plus className="w-5 h-5 ml-2" />
              إضافة جلسة
            </button>
          </div>
          {upcomingSessions.length > 0 ? (
            renderSessions(upcomingSessions)
          ) : (
            <div className="text-center text-gray-500 py-10 bg-white rounded-2xl shadow-lg">
              <p className="text-lg">لا توجد جلسات قادمة هذا الشهر.</p>
            </div>
          )}

          <h2 className="text-2xl font-bold text-gray-800 mt-8 mb-4 flex items-center">
            <Book className="w-6 h-6 ml-2 text-green-500" />
            الجلسات السابقة لهذا الشهر
          </h2>
          {pastSessions.length > 0 ? (
            renderSessions(pastSessions)
          ) : (
            <div className="text-center text-gray-500 py-10 bg-white rounded-2xl shadow-lg">
              <p className="text-lg">لا توجد جلسات سابقة هذا الشهر.</p>
            </div>
          )}
        </div>

        {/* نافذة إضافة جلسة */}
        {isAddSessionModalOpen && (
          <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md mx-auto">
              <h3 className="text-xl font-bold text-gray-800 mb-4 text-center">
                إضافة طالب وجلسات
              </h3>
              <div className="space-y-4">
                <input
                  type="text"
                  value={newStudentName}
                  onChange={(e) => setNewStudentName(e.target.value)}
                  placeholder="اسم الطالب"
                  className="w-full p-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-right transition-colors"
                />
                <input
                  type="text"
                  value={newSessionCourse}
                  onChange={(e) => setNewSessionCourse(e.target.value)}
                  placeholder="اسم الدورة"
                  className="w-full p-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-right transition-colors"
                />
                <label className="block text-sm font-medium text-gray-700">
                  يوم الجلسة
                </label>
                <select
                  value={newSessionDay}
                  onChange={(e) => setNewSessionDay(e.target.value)}
                  className="w-full p-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors"
                >
                  <option value="0">الأحد</option>
                  <option value="1">الاثنين</option>
                  <option value="2">الثلاثاء</option>
                  <option value="3">الأربعاء</option>
                  <option value="4">الخميس</option>
                  <option value="5">الجمعة</option>
                  <option value="6">السبت</option>
                </select>
                <label className="block text-sm font-medium text-gray-700">
                  وقت بدء الجلسة
                </label>
                <input
                  type="time"
                  value={newSessionTime}
                  onChange={(e) => setNewSessionTime(e.target.value)}
                  className="w-full p-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors"
                />
                <label className="block text-sm font-medium text-gray-700">
                  مدة الجلسة (بالدقائق)
                </label>
                <input
                  type="number"
                  value={newSessionDuration}
                  onChange={(e) => setNewSessionDuration(e.target.value)}
                  min="15"
                  step="15"
                  className="w-full p-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-right transition-colors"
                />
              </div>
              <div className="flex justify-end space-x-2 space-x-reverse mt-6">
                <button
                  onClick={() => setIsAddSessionModalOpen(false)}
                  className="px-6 py-2 bg-gray-300 rounded-xl text-gray-800 hover:bg-gray-400 transition-colors font-medium"
                >
                  إلغاء
                </button>
                <button
                  onClick={handleAddSession}
                  className="px-6 py-2 bg-blue-600 rounded-xl text-white hover:bg-blue-700 transition-colors font-medium"
                >
                  إضافة
                </button>
              </div>
            </div>
          </div>
        )}

        {/* نافذة التنبيه */}
        {isAlertOpen && (
          <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-sm mx-auto text-center border-t-4 border-blue-500">
              <p className="mb-4 text-gray-800 text-lg">{alertMessage}</p>
              <button
                onClick={closeAlertModal}
                className="px-6 py-2 bg-blue-600 rounded-xl text-white hover:bg-blue-700 transition-colors font-medium"
              >
                حسناً
              </button>
            </div>
          </div>
        )}

        {/* نافذة تأكيد الحذف */}
        {isDeleteModalOpen && (
          <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-sm mx-auto text-center border-t-4 border-red-500">
              <p className="mb-4 text-gray-800 text-lg">
                هل أنت متأكد من حذف هذه الجلسة؟
              </p>
              <div className="flex justify-center space-x-4 space-x-reverse">
                <button
                  onClick={cancelDelete}
                  className="px-6 py-2 bg-gray-300 rounded-xl text-gray-800 hover:bg-gray-400 transition-colors font-medium"
                >
                  إلغاء
                </button>
                <button
                  onClick={confirmDelete}
                  className="px-6 py-2 bg-red-600 rounded-xl text-white hover:bg-red-700 transition-colors font-medium"
                >
                  حذف
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
};

export default TeacherAdminApp;
