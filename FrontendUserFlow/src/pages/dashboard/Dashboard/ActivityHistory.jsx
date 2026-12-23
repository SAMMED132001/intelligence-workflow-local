
import { useEffect, useState } from "react";
import { Activity, ArrowLeft, Clock } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../../../utils/axiosConfig";

export default function ActivityHistory() {
  const navigate = useNavigate();
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchActivities = async () => {
      try {
        const response = await api.get("/activities/me");
        setActivities(Array.isArray(response.data) ? response.data : []);
      } catch (requestError) {
        console.error("Error fetching activity history:", requestError);
        setError("Unable to load your activity history.");
      } finally {
        setLoading(false);
      }
    };

    fetchActivities();
  }, []);

  const formatDate = (value) => {
    if (!value) return "Date unavailable";

    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value));
  };

  return (
    <div className="w-full px-4 sm:px-5 lg:px-6 xl:px-8 pb-8 transition-colors duration-300">

      {/* BACK BUTTON */}
      <div className="mb-5">
        <button
          type="button"
          onClick={() => navigate("/profile")}
          className="
            inline-flex items-center gap-2
            rounded-lg
            px-2 py-2
            text-sm font-medium
            text-blue-600 dark:text-blue-400
            hover:bg-blue-50 dark:hover:bg-blue-500/10
            transition-colors duration-200
          "
        >
          <ArrowLeft size={17} />
          <span>Back to Profile</span>
        </button>
      </div>

      {/* MAIN CARD */}
      <section
        className="
          w-full
          overflow-hidden
          rounded-[17px]
          border border-gray-200
          bg-white
          shadow-sm
          dark:border-slate-700
          dark:bg-[#111827]
        "
      >

        {/* HEADER */}
        <div
          className="
            flex flex-col
            sm:flex-row
            sm:items-center
            gap-4
            px-5 sm:px-6
            py-5 sm:py-6
            border-b
            border-gray-200
            dark:border-slate-700
          "
        >
          {/* ICON */}
          <div
            className="
              flex h-11 w-11
              shrink-0
              items-center justify-center
              rounded-full
              bg-blue-100
              text-blue-600
              dark:bg-blue-500/15
              dark:text-blue-400
            "
          >
            <Activity size={22} />
          </div>

          {/* TITLE */}
          <div className="min-w-0">
            <h1 className="text-xl font-semibold text-gray-900 dark:text-white">
              Activity History
            </h1>

            <p className="mt-1 text-sm leading-5 text-gray-500 dark:text-slate-400">
              Complete history of your account and ticket activity
            </p>
          </div>
        </div>

        {/* CONTENT */}
        <div className="px-5 sm:px-6 py-5 sm:py-6">

          {/* LOADING */}
          {loading && (
            <div className="py-10 text-center">
              <p className="text-sm text-gray-500 dark:text-slate-400">
                Loading activity history...
              </p>
            </div>
          )}

          {/* ERROR */}
          {!loading && error && (
            <div className="py-10 text-center">
              <p className="text-sm text-red-500 dark:text-red-400">
                {error}
              </p>
            </div>
          )}

          {/* EMPTY */}
          {!loading && !error && activities.length === 0 && (
            <div className="py-10 text-center">
              <p className="text-sm text-gray-500 dark:text-slate-400">
                No activity has been recorded yet.
              </p>
            </div>
          )}

          {/* ACTIVITY LIST */}
          {!loading && !error && activities.length > 0 && (
            <div className="w-full divide-y divide-gray-200 dark:divide-slate-700">

              {activities.map((item) => (
                <article
                  key={item.id}
                  className="
                    flex
                    items-start
                    gap-3 sm:gap-4
                    py-5
                    first:pt-0
                    last:pb-0
                  "
                >

                  {/* ACTIVITY ICON */}
                  <div
                    className="
                      mt-0.5
                      flex
                      h-9 w-9
                      shrink-0
                      items-center justify-center
                      rounded-full
                      bg-blue-100
                      text-blue-600
                      dark:bg-blue-500/15
                      dark:text-blue-400
                    "
                  >
                    <Clock size={17} />
                  </div>

                  {/* ACTIVITY CONTENT */}
                  <div className="min-w-0 flex-1">

                    <h2
                      className="
                        text-sm sm:text-[15px]
                        font-semibold
                        leading-5
                        text-gray-900
                        dark:text-white
                        break-words
                      "
                    >
                      {item.action_type || "Activity"}
                    </h2>

                    {item.description && (
                      <p
                        className="
                          mt-1
                          text-sm
                          leading-5
                          text-gray-600
                          dark:text-slate-300
                          break-words
                        "
                      >
                        {item.description}
                      </p>
                    )}

                    <div
                      className="
                        mt-2
                        flex
                        items-center
                        gap-1.5
                        text-xs
                        text-gray-400
                        dark:text-slate-500
                      "
                    >
                      <Clock size={13} />
                      <span>{formatDate(item.created_at)}</span>
                    </div>

                  </div>
                </article>
              ))}

            </div>
          )}
        </div>
      </section>
    </div>
  );
}
