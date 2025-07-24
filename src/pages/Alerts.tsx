import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import {
  AlertTriangle,
  Bell,
  CheckCircle,
  Clock,
  Save,
  Settings,
  Plus,
  X,
  User,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import toast from "react-hot-toast";
import { z } from "zod";
import { alertsService, authService } from "../utils/api";

const alertConfigSchema = z.object({
  high_threshold: z
    .number({
      required_error: "High threshold is required",
      invalid_type_error: "High threshold must be a number",
    })
    .min(100, "High threshold must be at least 100")
    .max(500, "High threshold must not exceed 500"),

  low_threshold: z
    .number({
      required_error: "Low threshold is required",
      invalid_type_error: "Low threshold must be a number",
    })
    .min(30, "Low threshold must be at least 30")
    .max(100, "Low threshold must not exceed 100"),

  notification_emails: z
    .array(z.string().email("Invalid email address"))
    .min(1, "At least one notification email is required"),
});

type AlertConfigForm = z.infer<typeof alertConfigSchema>;

interface AlertConfig {
  high_threshold: number;
  low_threshold: number;
  notification_emails: string[];
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

interface Alert {
  id: string;
  alert_type: string;
  message: string;
  acknowledged: boolean;
  acknowledged_at?: string;
  created_at: string;
  glucose_level: number;
  reading_timestamp: string;
  context: string;
}

export default function Alerts() {
  const [config, setConfig] = useState<AlertConfig | null>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [showConfig, setShowConfig] = useState(false);
  const [userEmail, setUserEmail] = useState<string>("");
  const [isTestingEmail, setIsTestingEmail] = useState(false);
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [isTriggeringReport, setIsTriggeringReport] = useState(false);
  const [userRole, setUserRole] = useState<string>("");

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
    watch,
  } = useForm<AlertConfigForm>({
    resolver: zodResolver(alertConfigSchema),
    defaultValues: {
      notification_emails: [] as string[],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "notification_emails",
  });

  const highThreshold = watch("high_threshold");
  const lowThreshold = watch("low_threshold");

  useEffect(() => {
    loadAlertsData();
  }, []);

  const loadAlertsData = async () => {
    try {
      const [configResponse, alertsResponse, profileResponse] =
        await Promise.all([
          alertsService.getConfig().catch(() => ({ data: null })),
          alertsService.getHistory({ limit: 50 }),
          authService.getProfile(),
        ]);

      setUserEmail(profileResponse.data.email);
      setUserRole(profileResponse.data.role);

      if (configResponse.data) {
        setConfig(configResponse.data);
        reset({
          high_threshold: configResponse.data.high_threshold,
          low_threshold: configResponse.data.low_threshold,
          notification_emails:
            configResponse.data.notification_emails.length > 0
              ? configResponse.data.notification_emails
              : [profileResponse.data.email],
        });
      } else {
        setShowConfig(true);
        reset({
          notification_emails: [profileResponse.data.email],
        });
      }

      setAlerts(alertsResponse.data.alerts);
    } catch (error) {
      console.error("Failed to load alerts data:", error);
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (data: AlertConfigForm) => {
    if (isSavingConfig) return; // Prevent double submission

    setIsSavingConfig(true);
    try {
      await alertsService.updateConfig(data);
      toast.success("Alert configuration saved successfully!");
      setShowConfig(false);
      loadAlertsData();
    } catch (error) {
      console.error("Failed to save alert configuration:", error);
      toast.error("Failed to save configuration. Please try again.");
    } finally {
      setIsSavingConfig(false);
    }
  };

  const acknowledgeAlert = async (alertId: string) => {
    try {
      await alertsService.acknowledge(alertId);
      toast.success("Alert acknowledged");
      loadAlertsData();
    } catch (error) {
      console.error("Failed to acknowledge alert:", error);
    }
  };

  const toggleAlerts = async () => {
    try {
      await alertsService.toggleConfig();
      toast.success(`Alerts ${config?.enabled ? "disabled" : "enabled"}`);
      loadAlertsData();
    } catch (error) {
      console.error("Failed to toggle alerts:", error);
    }
  };

  const testEmailNotification = async () => {
    if (!config) {
      toast.error("Please configure alerts first");
      return;
    }

    setIsTestingEmail(true);
    try {
      const response = await alertsService.testEmail();
      toast.success(
        `Test email sent successfully to ${response.data.recipients} recipient(s)!`
      );
    } catch (error: any) {
      console.error("Failed to send test email:", error);
      const errorMessage =
        error.response?.data?.error || "Failed to send test email";
      toast.error(errorMessage);
    } finally {
      setIsTestingEmail(false);
    }
  };

  const triggerWeeklyReport = async () => {
    setIsTriggeringReport(true);
    try {
      await alertsService.triggerWeeklyReport();
      toast.success("Weekly report generation triggered successfully! Check your email in a few moments.");
    } catch (error: any) {
      console.error("Failed to trigger weekly report:", error);
      const errorMessage =
        error.response?.data?.error || "Failed to trigger weekly report";
      toast.error(errorMessage);
    } finally {
      setIsTriggeringReport(false);
    }
  };

  const getAlertColor = (type: string) => {
    switch (type) {
      case "critical":
        return "bg-red-50 border-red-200 text-red-800";
      case "high":
        return "bg-orange-50 border-orange-200 text-orange-800";
      case "low":
        return "bg-yellow-50 border-yellow-200 text-yellow-800";
      default:
        return "bg-gray-50 border-gray-200 text-gray-800";
    }
  };

  const getAlertIcon = (type: string) => {
    switch (type) {
      case "critical":
        return <AlertTriangle className="h-5 w-5 text-red-500" />;
      case "high":
        return <AlertTriangle className="h-5 w-5 text-orange-500" />;
      case "low":
        return <AlertTriangle className="h-5 w-5 text-yellow-500" />;
      default:
        return <Bell className="h-5 w-5 text-gray-500" />;
    }
  };

  if (loading) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="h-64 bg-gray-200 rounded-lg"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            Alerts & Notifications
          </h1>
          <p className="text-gray-600 mt-2">
            Manage your glucose level alerts and notifications
          </p>
        </div>
        <div className="mt-4 sm:mt-0 flex flex-wrap gap-3">
          {config && (
            <>
              <button
                onClick={toggleAlerts}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  config.enabled
                    ? "bg-red-100 text-red-700 hover:bg-red-200"
                    : "bg-green-100 text-green-700 hover:bg-green-200"
                }`}
              >
                {config.enabled ? "Disable Alerts" : "Enable Alerts"}
              </button>
              <button
                onClick={testEmailNotification}
                disabled={isTestingEmail || !config.enabled}
                className={`inline-flex items-center px-4 py-2 rounded-lg font-medium transition-colors ${
                  isTestingEmail || !config.enabled
                    ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                    : "bg-green-100 text-green-700 hover:bg-green-200"
                }`}
              >
                {isTestingEmail && (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-green-600 mr-2"></div>
                )}
                <Bell className="h-4 w-4 mr-2" />
                {isTestingEmail ? "Sending..." : "Test Email"}
              </button>
              <button
                onClick={triggerWeeklyReport}
                disabled={isTriggeringReport || !config.enabled}
                className={`inline-flex items-center px-4 py-2 rounded-lg font-medium transition-colors ${
                  isTriggeringReport || !config.enabled
                    ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                    : "bg-purple-100 text-purple-700 hover:bg-purple-200"
                }`}
              >
                {isTriggeringReport && (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-purple-600 mr-2"></div>
                )}
                <Settings className="h-4 w-4 mr-2" />
                {isTriggeringReport ? "Generating..." : "Weekly Report"}
              </button>
            </>
          )}
          <button
            onClick={() => setShowConfig(!showConfig)}
            className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Settings className="h-5 w-5 mr-2" />
            Configure
          </button>
        </div>
      </div>

      {/* Alert Configuration */}
      {showConfig && (
        <div
          className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8"
          onClick={(e) => isSavingConfig && e.preventDefault()}
        >
          <h2 className="text-xl font-semibold text-gray-900 mb-6">
            Alert Configuration
          </h2>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  High Glucose Threshold (mg/dL)
                </label>
                <input
                  {...register("high_threshold", { valueAsNumber: true })}
                  type="number"
                  min="100"
                  max="500"
                  className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                    errors.high_threshold ? "border-red-300" : "border-gray-300"
                  }`}
                  placeholder="180"
                />
                {errors.high_threshold && (
                  <p className="mt-1 text-sm text-red-600">
                    {errors.high_threshold.message}
                  </p>
                )}
                <p className="mt-1 text-sm text-gray-500">
                  Alert when glucose level exceeds this value
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Low Glucose Threshold (mg/dL)
                </label>
                <input
                  {...register("low_threshold", { valueAsNumber: true })}
                  type="number"
                  min="30"
                  max="100"
                  className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                    errors.low_threshold ? "border-red-300" : "border-gray-300"
                  }`}
                  placeholder="70"
                />
                {errors.low_threshold && (
                  <p className="mt-1 text-sm text-red-600">
                    {errors.low_threshold.message}
                  </p>
                )}
                <p className="mt-1 text-sm text-gray-500">
                  Alert when glucose level falls below this value
                </p>
              </div>
            </div>

            {/* Threshold Validation */}
            {highThreshold && lowThreshold && highThreshold <= lowThreshold && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-sm text-red-700">
                  High threshold must be greater than low threshold
                </p>
              </div>
            )}

            {/* Notification Emails */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <label className="block text-sm font-medium text-gray-700">
                  Notification Emails
                </label>
                <button
                  type="button"
                  onClick={() => append("")}
                  className="inline-flex items-center px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Add Email
                </button>
              </div>

              <div className="space-y-3">
                {fields.map((field, index) => (
                  <div key={field.id} className="flex items-center space-x-2">
                    <div className="flex-1">
                      <input
                        {...register(`notification_emails.${index}` as const)}
                        type="email"
                        placeholder="Enter email address"
                        className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                          errors.notification_emails?.[index]
                            ? "border-red-300"
                            : "border-gray-300"
                        }`}
                      />
                      {errors.notification_emails?.[index] && (
                        <p className="mt-1 text-sm text-red-600">
                          {errors.notification_emails[index]?.message}
                        </p>
                      )}
                    </div>

                    {/* Add My Email Button - Only show if user email is not already in the list */}
                    {userEmail &&
                      !watch("notification_emails").includes(userEmail) && (
                        <button
                          type="button"
                          onClick={() => {
                            const currentValues = watch("notification_emails");
                            const newValues = [...currentValues];
                            newValues[index] = userEmail;
                            reset({
                              ...watch(),
                              notification_emails: newValues,
                            });
                          }}
                          className="px-3 py-2 text-sm bg-green-100 text-green-700 rounded-lg hover:bg-green-200 transition-colors flex items-center"
                          title="Use my email"
                        >
                          <User className="h-4 w-4 mr-1" />
                          Me
                        </button>
                      )}

                    {/* Remove Button */}
                    {fields.length > 1 && (
                      <button
                        type="button"
                        onClick={() => remove(index)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Remove email"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {errors.notification_emails && (
                <p className="mt-1 text-sm text-red-600">
                  {errors.notification_emails.message}
                </p>
              )}

              <p className="mt-2 text-sm text-gray-500">
                Alert notifications will be sent to all email addresses listed
                above
              </p>
            </div>

            <div className="flex justify-end space-x-4">
              <button
                type="button"
                onClick={() => setShowConfig(false)}
                disabled={isSavingConfig}
                className={`px-4 py-2 rounded-lg transition-colors ${
                  isSavingConfig
                    ? "text-gray-400 bg-gray-50 cursor-not-allowed"
                    : "text-gray-700 bg-gray-100 hover:bg-gray-200"
                }`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingConfig}
                className={`inline-flex items-center px-4 py-2 rounded-lg transition-colors ${
                  isSavingConfig
                    ? "bg-blue-400 cursor-not-allowed"
                    : "bg-blue-600 hover:bg-blue-700"
                } text-white`}
              >
                {isSavingConfig && (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                )}
                <Save className="h-5 w-5 mr-2" />
                {isSavingConfig ? "Saving..." : "Save Configuration"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Current Configuration Display */}
      {config && !showConfig && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900">
              Current Configuration
            </h2>
            <div
              className={`px-3 py-1 rounded-full text-sm font-medium ${
                config.enabled
                  ? "bg-green-100 text-green-800"
                  : "bg-red-100 text-red-800"
              }`}
            >
              {config.enabled ? "Enabled" : "Disabled"}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <p className="text-sm font-medium text-gray-600">
                High Threshold
              </p>
              <p className="text-2xl font-bold text-red-600">
                {config.high_threshold} mg/dL
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-600">Low Threshold</p>
              <p className="text-2xl font-bold text-yellow-600">
                {config.low_threshold} mg/dL
              </p>
            </div>
          </div>

          <div className="mt-6">
            <p className="text-sm font-medium text-gray-600 mb-3">
              Notification Emails
            </p>
            <div className="space-y-2">
              {config.notification_emails.map((email, index) => (
                <div
                  key={index}
                  className="flex items-center px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg"
                >
                  <Bell className="h-4 w-4 text-blue-600 mr-2" />
                  <span className="text-sm text-blue-800">{email}</span>
                  {email === userEmail && (
                    <span className="ml-2 px-2 py-1 bg-green-100 text-green-700 text-xs rounded-full">
                      You
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Alerts History */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">Alert History</h2>
        </div>

        {alerts.length === 0 ? (
          <div className="p-8 text-center">
            <Bell className="h-12 w-12 mx-auto mb-4 text-gray-300" />
            <p className="text-gray-500">No alerts found</p>
            <p className="text-sm text-gray-400">
              Alerts will appear here when glucose levels exceed your thresholds
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className={`p-6 ${getAlertColor(alert.alert_type)}`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start space-x-3">
                    {getAlertIcon(alert.alert_type)}
                    <div className="flex-1">
                      <div className="flex items-center space-x-2 mb-1">
                        <h3 className="font-medium">{alert.message}</h3>
                        <span
                          className={`px-2 py-1 text-xs font-medium rounded-full ${
                            alert.alert_type === "critical"
                              ? "bg-red-100 text-red-800"
                              : alert.alert_type === "high"
                              ? "bg-orange-100 text-orange-800"
                              : "bg-yellow-100 text-yellow-800"
                          }`}
                        >
                          {alert.alert_type.toUpperCase()}
                        </span>
                      </div>
                      <div className="text-sm opacity-75 space-y-1">
                        <div className="flex items-center space-x-4">
                          <span>Reading: {alert.glucose_level} mg/dL</span>
                          <span>
                            Context: {alert.context.replace("_", " ")}
                          </span>
                        </div>
                        <div className="flex items-center space-x-1">
                          <Clock className="h-4 w-4" />
                          <span>
                            {format(
                              new Date(alert.created_at),
                              "MMM dd, yyyy HH:mm"
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    {alert.acknowledged ? (
                      <div className="flex items-center text-green-600">
                        <CheckCircle className="h-5 w-5 mr-1" />
                        <span className="text-sm">Acknowledged</span>
                      </div>
                    ) : (
                      <button
                        onClick={() => acknowledgeAlert(alert.id)}
                        className="px-3 py-1 bg-white bg-opacity-50 hover:bg-opacity-75 rounded-lg text-sm font-medium transition-colors"
                      >
                        Acknowledge
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
