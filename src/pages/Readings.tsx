import { zodResolver } from "@hookform/resolvers/zod";
import { format, formatDistanceToNow } from "date-fns";
import { Activity, Plus, Info, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { z } from "zod";
import { readingsService } from "../utils/api";

// validation for the reading schema
export const readingSchema = z.object({
  glucose_level: z
    .number({ required_error: "Glucose level is required" })
    .min(20, "Glucose level must be at least 20")
    .max(800, "Glucose level cannot exceed 800"),

  timestamp: z
    .string({ required_error: "Timestamp is required" })
    .nonempty("Timestamp must not be empty"),
  context: z.enum(["FASTING", "PRE_MEAL", "POST_MEAL", "EXERCISE", "OTHER"], {
    errorMap: () => ({ message: "Please select a valid context" }),
  }),

  notes: z.string().max(1000, "Notes cannot exceed 1000 characters").optional(),

  medication_taken: z
    .boolean({ invalid_type_error: "Medication taken must be true or false" })
    .optional(),

  carbs_consumed: z
    .number({ invalid_type_error: "Carbs consumed must be a number" })
    .min(0, "Carbs consumed cannot be negative")
    .max(500, "Carbs consumed cannot exceed 500")
    .optional(),

  exercise_duration: z
    .number({ invalid_type_error: "Exercise duration must be a number" })
    .min(0, "Exercise duration cannot be negative")
    .max(480, "Exercise duration cannot exceed 480 minutes")
    .optional(),

  stress_level: z
    .number({ invalid_type_error: "Stress level must be a number" })
    .min(1, "Stress level must be at least 1")
    .max(10, "Stress level cannot exceed 10")
    .optional(),
});

type ReadingForm = z.infer<typeof readingSchema>;

interface Reading {
  id: string;
  glucose_level: number;
  timestamp: string;
  context: string;
  notes?: string;
  medication_taken: boolean;
  carbs_consumed: number;
  exercise_duration: number;
  stress_level?: number;
  created_at: string;
}

// Tooltip component for field descriptions
const Tooltip = ({
  children,
  text,
}: {
  children: React.ReactNode;
  text: string;
}) => {
  const [showTooltip, setShowTooltip] = useState(false);
  const [position, setPosition] = useState<"top" | "right" | "bottom">("top");

  const handleMouseEnter = (e: React.MouseEvent) => {
    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    const modalElement = target.closest(".bg-white.rounded-xl");

    if (modalElement) {
      const modalRect = modalElement.getBoundingClientRect();
      const spaceAbove = rect.top - modalRect.top;
      const spaceBelow = modalRect.bottom - rect.bottom;
      const spaceRight = modalRect.right - rect.right;

      // If not enough space above (less than 100px), try right or bottom
      if (spaceAbove < 100) {
        if (spaceRight > 300) {
          setPosition("right");
        } else if (spaceBelow > 100) {
          setPosition("bottom");
        } else {
          setPosition("right"); // Force right if no good options
        }
      } else {
        setPosition("top");
      }
    } else {
      setPosition("top");
    }

    setShowTooltip(true);
  };

  const handleMouseLeave = () => {
    setShowTooltip(false);
  };

  const getTooltipClasses = () => {
    const baseClasses =
      "absolute z-[60] px-3 py-2 text-sm text-white bg-gray-900 rounded-lg shadow-lg w-72";

    switch (position) {
      case "top":
        return `${baseClasses} bottom-full mb-2 left-1/2 transform -translate-x-1/2`;
      case "right":
        return `${baseClasses} left-full ml-2 top-1/2 transform -translate-y-1/2`;
      case "bottom":
        return `${baseClasses} top-full mt-2 left-1/2 transform -translate-x-1/2`;
      default:
        return `${baseClasses} bottom-full mb-2 left-1/2 transform -translate-x-1/2`;
    }
  };

  const getArrowClasses = () => {
    switch (position) {
      case "top":
        return "absolute top-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-gray-900";
      case "right":
        return "absolute right-full top-1/2 transform -translate-y-1/2 w-0 h-0 border-t-4 border-b-4 border-r-4 border-transparent border-r-gray-900";
      case "bottom":
        return "absolute bottom-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-b-4 border-transparent border-b-gray-900";
      default:
        return "absolute top-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-gray-900";
    }
  };

  return (
    <div className="relative inline-block">
      <div
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className="cursor-help"
      >
        {children}
      </div>
      {showTooltip && (
        <div className={getTooltipClasses()}>
          {text}
          <div className={getArrowClasses()}></div>
        </div>
      )}
    </div>
  );
};

export default function Readings() {
  const [readings, setReadings] = useState<Reading[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [readingToDelete, setReadingToDelete] = useState<Reading | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedReading, setSelectedReading] = useState<Reading | null>(null);
  const [filters, setFilters] = useState({
    startDate: "",
    endDate: "",
    context: "",
    search: "",
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ReadingForm>({
    resolver: zodResolver(readingSchema),
    defaultValues: {
      timestamp: new Date().toISOString().slice(0, 16),
      medication_taken: false,
      carbs_consumed: 0,
      exercise_duration: 0,
    },
  });

  useEffect(() => {
    loadReadings();
  }, [filters]);

  const loadReadings = async () => {
    try {
      const params: any = {};
      if (filters.startDate) params.startDate = filters.startDate;
      if (filters.endDate) params.endDate = filters.endDate;
      if (filters.context) params.context = filters.context;

      const response = await readingsService.getAll(params);
      setReadings(response.data.readings);
    } catch (error) {
      console.error("Failed to load readings:", error);
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (data: ReadingForm) => {
    if (isSubmitting) return; // Prevent double submission

    setIsSubmitting(true);
    try {
      await readingsService.create({
        ...data,
        timestamp: new Date(data.timestamp).toISOString(),
      });

      toast.success("Reading recorded successfully!");
      reset();
      setShowAddForm(false);
      loadReadings();
    } catch (error) {
      console.error("Failed to create reading:", error);
      toast.error("Failed to save reading. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const getContextColor = (context: string) => {
    const colors = {
      FASTING: "bg-blue-100 text-blue-800",
      PRE_MEAL: "bg-yellow-100 text-yellow-800",
      POST_MEAL: "bg-green-100 text-green-800",
      EXERCISE: "bg-purple-100 text-purple-800",
      OTHER: "bg-gray-100 text-gray-800",
    };
    return colors[context as keyof typeof colors] || colors.OTHER;
  };

  const getGlucoseColor = (level: number) => {
    if (level < 70) return "text-yellow-600";
    if (level > 180) return "text-red-600";
    return "text-green-600";
  };

  const contextLabels = {
    FASTING: "Fasting",
    PRE_MEAL: "Before Meal",
    POST_MEAL: "After Meal",
    EXERCISE: "Exercise",
    OTHER: "Other",
  };

  const handleDeleteClick = (reading: Reading) => {
    setReadingToDelete(reading);
    setShowDeleteModal(true);
  };

  const handleDeleteConfirm = async () => {
    if (!readingToDelete || isDeleting) return;

    setIsDeleting(true);
    try {
      await readingsService.delete(readingToDelete.id);
      toast.success("Reading deleted successfully!");
      setShowDeleteModal(false);
      setReadingToDelete(null);
      loadReadings(); // Refresh the list
    } catch (error) {
      console.error("Failed to delete reading:", error);
      toast.error("Failed to delete reading. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteCancel = () => {
    if (isDeleting) return;
    setShowDeleteModal(false);
    setReadingToDelete(null);
  };

  const handleReadingClick = (reading: Reading) => {
    setSelectedReading(reading);
    setShowDetailModal(true);
  };

  const handleDetailModalClose = () => {
    setShowDetailModal(false);
    setSelectedReading(null);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Glucose Readings</h1>
          <p className="text-gray-600 mt-2">
            Track and manage your glucose measurements
          </p>
        </div>
        <button
          onClick={() => setShowAddForm(true)}
          className="mt-4 sm:mt-0 inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="h-5 w-5 mr-2" />
          Add Reading
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Start Date
            </label>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) =>
                setFilters({ ...filters, startDate: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              End Date
            </label>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) =>
                setFilters({ ...filters, endDate: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Context
            </label>
            <select
              value={filters.context}
              onChange={(e) =>
                setFilters({ ...filters, context: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">All Contexts</option>
              <option value="FASTING">Fasting</option>
              <option value="PRE_MEAL">Before Meal</option>
              <option value="POST_MEAL">After Meal</option>
              <option value="EXERCISE">Exercise</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              onClick={() =>
                setFilters({
                  startDate: "",
                  endDate: "",
                  context: "",
                  search: "",
                })
              }
              className="w-full px-4 py-2 text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
            >
              Clear Filters
            </button>
          </div>
        </div>
      </div>

      {/* Add Reading Modal */}
      {showAddForm && (
        <div
          className="fixed inset-0 backdrop-blur-sm flex items-center justify-center p-4 z-50"
          onClick={() => !isSubmitting && setShowAddForm(false)}
        >
          <div
            className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-screen overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-6">
                Add New Reading
              </h2>

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="flex items-center text-sm font-medium text-gray-700 mb-2">
                      Glucose Level (mg/dL) *
                      <Tooltip text="Your blood glucose measurement in milligrams per deciliter. Normal range is typically 70-180 mg/dL. Values below 70 indicate low blood sugar, above 180 indicate high blood sugar.">
                        <Info className="h-4 w-4 ml-1 text-gray-400" />
                      </Tooltip>
                    </label>
                    <input
                      {...register("glucose_level", { valueAsNumber: true })}
                      type="number"
                      min="20"
                      max="800"
                      className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                        errors.glucose_level
                          ? "border-red-300"
                          : "border-gray-300"
                      }`}
                      placeholder="Enter glucose level"
                    />
                    {errors.glucose_level && (
                      <p className="mt-1 text-sm text-red-600">
                        {errors.glucose_level.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="flex items-center text-sm font-medium text-gray-700 mb-2">
                      Date & Time *
                      <Tooltip text="When you took this glucose reading. Accurate timing helps track patterns and correlate with meals, medication, and activities.">
                        <Info className="h-4 w-4 ml-1 text-gray-400" />
                      </Tooltip>
                    </label>
                    <input
                      {...register("timestamp")}
                      type="datetime-local"
                      className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                        errors.timestamp ? "border-red-300" : "border-gray-300"
                      }`}
                    />
                    {errors.timestamp && (
                      <p className="mt-1 text-sm text-red-600">
                        {errors.timestamp.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="flex items-center text-sm font-medium text-gray-700 mb-2">
                      Context *
                      <Tooltip text="The situation when you took this reading. Fasting: 8+ hours without food. Pre-meal: Before eating. Post-meal: 1-2 hours after eating. Exercise: During or after physical activity.">
                        <Info className="h-4 w-4 ml-1 text-gray-400" />
                      </Tooltip>
                    </label>
                    <select
                      {...register("context")}
                      className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                        errors.context ? "border-red-300" : "border-gray-300"
                      }`}
                    >
                      <option value="">Select context</option>
                      <option value="FASTING">Fasting</option>
                      <option value="PRE_MEAL">Before Meal</option>
                      <option value="POST_MEAL">After Meal</option>
                      <option value="EXERCISE">Exercise</option>
                      <option value="OTHER">Other</option>
                    </select>
                    {errors.context && (
                      <p className="mt-1 text-sm text-red-600">
                        {errors.context.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="flex items-center text-sm font-medium text-gray-700 mb-2">
                      Carbs Consumed (g)
                      <Tooltip text="Amount of carbohydrates eaten in grams. This helps correlate glucose spikes with food intake. Check nutrition labels or use a food tracking app for accuracy.">
                        <Info className="h-4 w-4 ml-1 text-gray-400" />
                      </Tooltip>
                    </label>
                    <input
                      {...register("carbs_consumed", { valueAsNumber: true })}
                      type="number"
                      min="0"
                      max="500"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="0"
                    />
                  </div>

                  <div>
                    <label className="flex items-center text-sm font-medium text-gray-700 mb-2">
                      Exercise Duration (minutes)
                      <Tooltip text="How long you exercised in minutes. Physical activity typically lowers blood glucose levels. Include walking, sports, gym workouts, or any physical activity.">
                        <Info className="h-4 w-4 ml-1 text-gray-400" />
                      </Tooltip>
                    </label>
                    <input
                      {...register("exercise_duration", {
                        valueAsNumber: true,
                      })}
                      type="number"
                      min="0"
                      max="480"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="0"
                    />
                  </div>

                  <div>
                    <label className="flex items-center text-sm font-medium text-gray-700 mb-2">
                      Stress Level (1-10)
                      <Tooltip text="Rate your stress level from 1 (very calm) to 10 (extremely stressed). Stress can raise blood glucose levels due to hormone release. Consider work, personal, or health-related stress.">
                        <Info className="h-4 w-4 ml-1 text-gray-400" />
                      </Tooltip>
                    </label>
                    <input
                      {...register("stress_level", { valueAsNumber: true })}
                      type="number"
                      min="1"
                      max="10"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="5"
                    />
                  </div>
                </div>

                <div>
                  <label className="flex items-center">
                    <input
                      {...register("medication_taken")}
                      type="checkbox"
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="ml-2 text-sm text-gray-700">
                      Medication taken
                    </span>
                    <Tooltip text="Check this if you've taken your diabetes medication (insulin, metformin, etc.) before this reading. This helps track how medication affects your glucose levels.">
                      <Info className="h-4 w-4 ml-1 text-gray-400" />
                    </Tooltip>
                  </label>
                </div>

                <div>
                  <label className="flex items-center text-sm font-medium text-gray-700 mb-2">
                    Notes
                    <Tooltip text="Add any additional context about this reading. Examples: 'Felt dizzy', 'After birthday cake', 'Forgot morning medication', 'Stressful day at work'. These details help identify patterns.">
                      <Info className="h-4 w-4 ml-1 text-gray-400" />
                    </Tooltip>
                  </label>
                  <textarea
                    {...register("notes")}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Optional notes about this reading..."
                  />
                </div>

                <div className="flex justify-end space-x-4">
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    disabled={isSubmitting}
                    className={`px-4 py-2 rounded-lg transition-colors ${
                      isSubmitting
                        ? "text-gray-400 bg-gray-50 cursor-not-allowed"
                        : "text-gray-700 bg-gray-100 hover:bg-gray-200"
                    }`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className={`px-4 py-2 rounded-lg transition-colors flex items-center ${
                      isSubmitting
                        ? "bg-blue-400 cursor-not-allowed"
                        : "bg-blue-600 hover:bg-blue-700"
                    } text-white`}
                  >
                    {isSubmitting && (
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    )}
                    {isSubmitting ? "Saving..." : "Save Reading"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Readings List */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        {loading ? (
          <div className="p-8 text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <p className="mt-2 text-gray-600">Loading readings...</p>
          </div>
        ) : readings.length === 0 ? (
          <div className="p-8 text-center">
            <Activity className="h-12 w-12 mx-auto mb-4 text-gray-300" />
            <p className="text-gray-500">No readings found</p>
            <p className="text-sm text-gray-400">
              Start by adding your first glucose reading
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Glucose Level
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Context
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {readings.map((reading) => (
                  <tr
                    key={reading.id}
                    className="hover:bg-gray-50 cursor-pointer"
                    onClick={() => handleReadingClick(reading)}
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex flex-col">
                        <span
                          className={`text-lg font-semibold ${getGlucoseColor(
                            reading.glucose_level
                          )}`}
                        >
                          {reading.glucose_level} mg/dL
                        </span>
                        <span className="text-sm text-gray-500">
                          {/* {format(
                            new Date(reading.timestamp),
                            "MMM dd, yyyy HH:mm"
                          )} */}

                          {formatDistanceToNow(new Date(reading.timestamp), {
                            addSuffix: true,
                          })}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getContextColor(
                          reading.context
                        )}`}
                      >
                        {
                          contextLabels[
                            reading.context as keyof typeof contextLabels
                          ]
                        }
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteClick(reading);
                        }}
                        className="text-red-600 hover:text-red-800 transition-colors p-1 rounded hover:bg-red-50"
                        title="Delete reading"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Reading Detail Modal */}
      {showDetailModal && selectedReading && (
        <div
          className="fixed inset-0 backdrop-blur-sm flex items-center justify-center p-4 z-50"
          onClick={handleDetailModalClose}
        >
          <div
            className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-screen overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-gray-900">
                  Reading Details
                </h2>
                <button
                  onClick={handleDetailModalClose}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <svg
                    className="h-6 w-6"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>

              <div className="space-y-6">
                {/* Main Reading Info */}
                <div className="bg-gray-50 rounded-lg p-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="text-center md:text-left">
                      <h3 className="text-sm font-medium text-gray-600 mb-2">
                        Glucose Level
                      </h3>
                      <p
                        className={`text-3xl font-bold ${getGlucoseColor(
                          selectedReading.glucose_level
                        )}`}
                      >
                        {selectedReading.glucose_level} mg/dL
                      </p>
                    </div>
                    <div className="text-center md:text-left">
                      <h3 className="text-sm font-medium text-gray-600 mb-2">
                        Context
                      </h3>
                      <span
                        className={`inline-flex px-3 py-1 text-sm font-medium rounded-full ${getContextColor(
                          selectedReading.context
                        )}`}
                      >
                        {
                          contextLabels[
                            selectedReading.context as keyof typeof contextLabels
                          ]
                        }
                      </span>
                    </div>
                  </div>
                </div>

                {/* Date & Time */}
                <div>
                  <h3 className="text-sm font-medium text-gray-600 mb-2">
                    Date & Time
                  </h3>
                  <p className="text-lg text-gray-900">
                    {format(
                      new Date(selectedReading.timestamp),
                      "EEEE, MMMM dd, yyyy 'at' HH:mm"
                    )}
                  </p>
                </div>

                {/* Additional Information */}
                <div>
                  <h3 className="text-sm font-medium text-gray-600 mb-4">
                    Additional Information
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-white border border-gray-200 rounded-lg p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">
                          Medication Taken
                        </span>
                        <span
                          className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                            selectedReading.medication_taken
                              ? "bg-green-100 text-green-800"
                              : "bg-gray-100 text-gray-800"
                          }`}
                        >
                          {selectedReading.medication_taken ? "Yes" : "No"}
                        </span>
                      </div>
                    </div>

                    <div className="bg-white border border-gray-200 rounded-lg p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">
                          Carbs Consumed
                        </span>
                        <span className="text-sm font-medium text-gray-900">
                          {selectedReading.carbs_consumed || 0}g
                        </span>
                      </div>
                    </div>

                    <div className="bg-white border border-gray-200 rounded-lg p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">
                          Exercise Duration
                        </span>
                        <span className="text-sm font-medium text-gray-900">
                          {selectedReading.exercise_duration || 0} min
                        </span>
                      </div>
                    </div>

                    <div className="bg-white border border-gray-200 rounded-lg p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">
                          Stress Level
                        </span>
                        <span className="text-sm font-medium text-gray-900">
                          {selectedReading.stress_level
                            ? `${selectedReading.stress_level}/10`
                            : "Not recorded"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Notes */}
                {selectedReading.notes && (
                  <div>
                    <h3 className="text-sm font-medium text-gray-600 mb-2">
                      Notes
                    </h3>
                    <div className="bg-white border border-gray-200 rounded-lg p-4">
                      <p className="text-gray-900 whitespace-pre-wrap">
                        {selectedReading.notes}
                      </p>
                    </div>
                  </div>
                )}

                {/* Actions */}
                <div className="flex justify-end space-x-4 pt-4 border-t border-gray-200">
                  <button
                    onClick={() => {
                      handleDetailModalClose();
                      handleDeleteClick(selectedReading);
                    }}
                    className="px-4 py-2 text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition-colors flex items-center"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete Reading
                  </button>
                  <button
                    onClick={handleDetailModalClose}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && readingToDelete && (
        <div
          className="fixed inset-0 backdrop-blur-sm flex items-center justify-center p-4 z-50"
          onClick={() => !isDeleting && handleDeleteCancel()}
        >
          <div
            className="bg-white rounded-xl shadow-xl max-w-md w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <div className="flex items-center mb-4">
                <div className="flex-shrink-0 w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                  <Trash2 className="h-5 w-5 text-red-600" />
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-semibold text-gray-900">
                    Delete Reading
                  </h3>
                  <p className="text-sm text-gray-500">
                    This action cannot be undone
                  </p>
                </div>
              </div>

              <div className="mb-6">
                <p className="text-gray-700 mb-4">
                  Are you sure you want to delete this glucose reading?
                </p>
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="font-medium text-gray-600">Date:</span>
                      <p className="text-gray-900">
                        {format(
                          new Date(readingToDelete.timestamp),
                          "MMM dd, yyyy HH:mm"
                        )}
                      </p>
                    </div>
                    <div>
                      <span className="font-medium text-gray-600">
                        Glucose:
                      </span>
                      <p
                        className={`font-semibold ${getGlucoseColor(
                          readingToDelete.glucose_level
                        )}`}
                      >
                        {readingToDelete.glucose_level} mg/dL
                      </p>
                    </div>
                    <div>
                      <span className="font-medium text-gray-600">
                        Context:
                      </span>
                      <p className="text-gray-900">
                        {
                          contextLabels[
                            readingToDelete.context as keyof typeof contextLabels
                          ]
                        }
                      </p>
                    </div>
                    {readingToDelete.notes && (
                      <div className="col-span-2">
                        <span className="font-medium text-gray-600">
                          Notes:
                        </span>
                        <p className="text-gray-900 truncate">
                          {readingToDelete.notes}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex justify-end space-x-4">
                <button
                  type="button"
                  onClick={handleDeleteCancel}
                  disabled={isDeleting}
                  className={`px-4 py-2 rounded-lg transition-colors ${
                    isDeleting
                      ? "text-gray-400 bg-gray-50 cursor-not-allowed"
                      : "text-gray-700 bg-gray-100 hover:bg-gray-200"
                  }`}
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteConfirm}
                  disabled={isDeleting}
                  className={`px-4 py-2 rounded-lg transition-colors flex items-center ${
                    isDeleting
                      ? "bg-red-400 cursor-not-allowed"
                      : "bg-red-600 hover:bg-red-700"
                  } text-white`}
                >
                  {isDeleting && (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  )}
                  {isDeleting ? "Deleting..." : "Delete Reading"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
