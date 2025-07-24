import { zodResolver } from '@hookform/resolvers/zod';
import { format } from 'date-fns';
import { AlertTriangle, Bell, CheckCircle, Clock, Save, Settings } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { z } from 'zod';
import { alertsService } from '../utils/api';

const alertConfigSchema = z.object({
  high_threshold: z.number().min(100).max(500),
  low_threshold: z.number().min(30).max(100),
  notification_methods: z.array(z.string()).min(1, 'Select at least one notification method'),
});

type AlertConfigForm = z.infer<typeof alertConfigSchema>;

interface AlertConfig {
  high_threshold: number;
  low_threshold: number;
  notification_methods: string[];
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

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
    watch,
  } = useForm<AlertConfigForm>({
    resolver: zodResolver(alertConfigSchema),
  });

  const highThreshold = watch('high_threshold');
  const lowThreshold = watch('low_threshold');

  useEffect(() => {
    loadAlertsData();
  }, []);

  const loadAlertsData = async () => {
    try {
      const [configResponse, alertsResponse] = await Promise.all([
        alertsService.getConfig().catch(() => ({ data: null })),
        alertsService.getHistory({ limit: 50 }),
      ]);

      if (configResponse.data) {
        setConfig(configResponse.data);
        reset({
          high_threshold: configResponse.data.high_threshold,
          low_threshold: configResponse.data.low_threshold,
          notification_methods: configResponse.data.notification_methods,
        });
      } else {
        setShowConfig(true);
      }

      setAlerts(alertsResponse.data.alerts);
    } catch (error) {
      console.error('Failed to load alerts data:', error);
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (data: AlertConfigForm) => {
    try {
      await alertsService.updateConfig(data);
      toast.success('Alert configuration saved successfully!');
      setShowConfig(false);
      loadAlertsData();
    } catch (error) {
      console.error('Failed to save alert configuration:', error);
    }
  };

  const acknowledgeAlert = async (alertId: string) => {
    try {
      await alertsService.acknowledge(alertId);
      toast.success('Alert acknowledged');
      loadAlertsData();
    } catch (error) {
      console.error('Failed to acknowledge alert:', error);
    }
  };

  const toggleAlerts = async () => {
    try {
      await alertsService.toggleConfig();
      toast.success(`Alerts ${config?.enabled ? 'disabled' : 'enabled'}`);
      loadAlertsData();
    } catch (error) {
      console.error('Failed to toggle alerts:', error);
    }
  };

  const getAlertColor = (type: string) => {
    switch (type) {
      case 'critical':
        return 'bg-red-50 border-red-200 text-red-800';
      case 'high':
        return 'bg-orange-50 border-orange-200 text-orange-800';
      case 'low':
        return 'bg-yellow-50 border-yellow-200 text-yellow-800';
      default:
        return 'bg-gray-50 border-gray-200 text-gray-800';
    }
  };

  const getAlertIcon = (type: string) => {
    switch (type) {
      case 'critical':
        return <AlertTriangle className="h-5 w-5 text-red-500" />;
      case 'high':
        return <AlertTriangle className="h-5 w-5 text-orange-500" />;
      case 'low':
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
          <h1 className="text-3xl font-bold text-gray-900">Alerts & Notifications</h1>
          <p className="text-gray-600 mt-2">Manage your glucose level alerts and notifications</p>
        </div>
        <div className="mt-4 sm:mt-0 flex space-x-3">
          {config && (
            <button
              onClick={toggleAlerts}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                config.enabled
                  ? 'bg-red-100 text-red-700 hover:bg-red-200'
                  : 'bg-green-100 text-green-700 hover:bg-green-200'
              }`}
            >
              {config.enabled ? 'Disable Alerts' : 'Enable Alerts'}
            </button>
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
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">Alert Configuration</h2>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  High Glucose Threshold (mg/dL)
                </label>
                <input
                  {...register('high_threshold', { valueAsNumber: true })}
                  type="number"
                  min="100"
                  max="500"
                  className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                    errors.high_threshold ? 'border-red-300' : 'border-gray-300'
                  }`}
                  placeholder="180"
                />
                {errors.high_threshold && (
                  <p className="mt-1 text-sm text-red-600">{errors.high_threshold.message}</p>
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
                  {...register('low_threshold', { valueAsNumber: true })}
                  type="number"
                  min="30"
                  max="100"
                  className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                    errors.low_threshold ? 'border-red-300' : 'border-gray-300'
                  }`}
                  placeholder="70"
                />
                {errors.low_threshold && (
                  <p className="mt-1 text-sm text-red-600">{errors.low_threshold.message}</p>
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

            {/* Notification Methods */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                Notification Methods
              </label>
              <div className="space-y-3">
                <label className="flex items-center">
                  <input
                    {...register('notification_methods')}
                    type="checkbox"
                    value="email"
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="ml-2 text-sm text-gray-700">Email notifications</span>
                </label>
                <label className="flex items-center">
                  <input
                    {...register('notification_methods')}
                    type="checkbox"
                    value="sms"
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="ml-2 text-sm text-gray-700">SMS notifications</span>
                </label>
                <label className="flex items-center">
                  <input
                    {...register('notification_methods')}
                    type="checkbox"
                    value="push"
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="ml-2 text-sm text-gray-700">Push notifications</span>
                </label>
              </div>
              {errors.notification_methods && (
                <p className="mt-1 text-sm text-red-600">{errors.notification_methods.message}</p>
              )}
            </div>

            <div className="flex justify-end space-x-4">
              <button
                type="button"
                onClick={() => setShowConfig(false)}
                className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <Save className="h-5 w-5 mr-2" />
                Save Configuration
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Current Configuration Display */}
      {config && !showConfig && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900">Current Configuration</h2>
            <div className={`px-3 py-1 rounded-full text-sm font-medium ${
              config.enabled
                ? 'bg-green-100 text-green-800'
                : 'bg-red-100 text-red-800'
            }`}>
              {config.enabled ? 'Enabled' : 'Disabled'}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <p className="text-sm font-medium text-gray-600">High Threshold</p>
              <p className="text-2xl font-bold text-red-600">{config.high_threshold} mg/dL</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-600">Low Threshold</p>
              <p className="text-2xl font-bold text-yellow-600">{config.low_threshold} mg/dL</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-600">Notification Methods</p>
              <div className="flex flex-wrap gap-2 mt-1">
                {config.notification_methods.map((method) => (
                  <span
                    key={method}
                    className="px-2 py-1 bg-blue-100 text-blue-800 text-sm rounded-full"
                  >
                    {method.toUpperCase()}
                  </span>
                ))}
              </div>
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
            <p className="text-sm text-gray-400">Alerts will appear here when glucose levels exceed your thresholds</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {alerts.map((alert) => (
              <div key={alert.id} className={`p-6 ${getAlertColor(alert.alert_type)}`}>
                <div className="flex items-start justify-between">
                  <div className="flex items-start space-x-3">
                    {getAlertIcon(alert.alert_type)}
                    <div className="flex-1">
                      <div className="flex items-center space-x-2 mb-1">
                        <h3 className="font-medium">{alert.message}</h3>
                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                          alert.alert_type === 'critical'
                            ? 'bg-red-100 text-red-800'
                            : alert.alert_type === 'high'
                            ? 'bg-orange-100 text-orange-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }`}>
                          {alert.alert_type.toUpperCase()}
                        </span>
                      </div>
                      <div className="text-sm opacity-75 space-y-1">
                        <div className="flex items-center space-x-4">
                          <span>Reading: {alert.glucose_level} mg/dL</span>
                          <span>Context: {alert.context.replace('_', ' ')}</span>
                        </div>
                        <div className="flex items-center space-x-1">
                          <Clock className="h-4 w-4" />
                          <span>{format(new Date(alert.created_at), 'MMM dd, yyyy HH:mm')}</span>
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