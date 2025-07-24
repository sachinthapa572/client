import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Activity, TrendingUp, Target, AlertTriangle, Calendar, Phone, Mail } from 'lucide-react';
import { usersService } from '../utils/api';
import { format } from 'date-fns';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

interface PatientDetail {
  patient: {
    id: string;
    email: string;
    first_name: string;
    last_name: string;
    date_of_birth?: string;
    phone?: string;
    medical_record_number?: string;
    emergency_contact_name?: string;
    emergency_contact_phone?: string;
    last_login_at?: string;
    created_at: string;
  };
  stats: {
    total_readings: number;
    avg_glucose: number;
    min_glucose: number;
    max_glucose: number;
    low_readings: number;
    high_readings: number;
  };
  recentAlerts: Array<{
    alert_type: string;
    message: string;
    acknowledged: boolean;
    created_at: string;
  }>;
}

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
}

export default function PatientDetail() {
  const { patientId } = useParams<{ patientId: string }>();
  const [patientDetail, setPatientDetail] = useState<PatientDetail | null>(null);
  const [readings, setReadings] = useState<Reading[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeframe, setTimeframe] = useState('week');

  useEffect(() => {
    if (patientId) {
      loadPatientData();
    }
  }, [patientId, timeframe]);

  const loadPatientData = async () => {
    if (!patientId) return;
    
    try {
      const days = timeframe === 'week' ? 7 : timeframe === 'month' ? 30 : 90;
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const [detailResponse, readingsResponse] = await Promise.all([
        usersService.getPatientDetail(patientId),
        usersService.getPatientReadings(patientId, {
          startDate: startDate.toISOString(),
          endDate: new Date().toISOString(),
          limit: 100,
        }),
      ]);

      setPatientDetail(detailResponse.data);
      setReadings(readingsResponse.data.readings);
    } catch (error) {
      console.error('Failed to load patient data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getGlucoseColor = (level: number) => {
    if (level < 70) return 'text-yellow-600';
    if (level > 180) return 'text-red-600';
    return 'text-green-600';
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

  const chartData = readings
    .slice(-30) // Last 30 readings
    .map(reading => ({
      date: format(new Date(reading.timestamp), 'MMM dd HH:mm'),
      glucose: reading.glucose_level,
      context: reading.context,
    }));

  if (loading) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-8">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-32 bg-gray-200 rounded-lg"></div>
            ))}
          </div>
          <div className="h-80 bg-gray-200 rounded-lg"></div>
        </div>
      </div>
    );
  }

  if (!patientDetail) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <div className="text-center">
          <p className="text-gray-500">Patient not found</p>
          <Link to="/patients" className="text-blue-600 hover:text-blue-700">
            Back to Patients
          </Link>
        </div>
      </div>
    );
  }

  const { patient, stats, recentAlerts } = patientDetail;
  const timeInRange = stats.total_readings > 0 
    ? ((stats.total_readings - stats.low_readings - stats.high_readings) / stats.total_readings) * 100 
    : 0;

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center mb-8">
        <Link
          to="/patients"
          className="mr-4 p-2 text-gray-400 hover:text-gray-600 transition-colors"
        >
          <ArrowLeft className="h-6 w-6" />
        </Link>
        <div className="flex-1">
          <div className="flex items-center space-x-4">
            <div className="h-16 w-16 rounded-full bg-blue-100 flex items-center justify-center">
              <span className="text-2xl font-medium text-blue-600">
                {patient.first_name[0]}{patient.last_name[0]}
              </span>
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">
                {patient.first_name} {patient.last_name}
              </h1>
              <div className="flex items-center space-x-4 mt-2 text-gray-600">
                <div className="flex items-center">
                  <Mail className="h-4 w-4 mr-1" />
                  {patient.email}
                </div>
                {patient.phone && (
                  <div className="flex items-center">
                    <Phone className="h-4 w-4 mr-1" />
                    {patient.phone}
                  </div>
                )}
                {patient.medical_record_number && (
                  <div className="font-mono">
                    MRN: {patient.medical_record_number}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        
        {/* Timeframe Selector */}
        <div>
          <select
            value={timeframe}
            onChange={(e) => setTimeframe(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="week">Last 7 Days</option>
            <option value="month">Last 30 Days</option>
            <option value="quarter">Last 90 Days</option>
          </select>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Average Glucose</p>
              <p className="text-3xl font-bold text-gray-900 mt-2">
                {stats.avg_glucose ? Math.round(stats.avg_glucose) : 'N/A'} 
                {stats.avg_glucose && <span className="text-lg text-gray-500 ml-1">mg/dL</span>}
              </p>
            </div>
            <div className="p-3 bg-blue-100 rounded-lg">
              <Activity className="h-6 w-6 text-blue-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Time in Range</p>
              <p className={`text-3xl font-bold mt-2 ${
                timeInRange >= 70 ? 'text-green-600' : timeInRange >= 50 ? 'text-yellow-600' : 'text-red-600'
              }`}>
                {Math.round(timeInRange)}%
              </p>
            </div>
            <div className="p-3 bg-green-100 rounded-lg">
              <Target className="h-6 w-6 text-green-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">High Readings</p>
              <p className="text-3xl font-bold text-red-600 mt-2">{stats.high_readings}</p>
            </div>
            <div className="p-3 bg-red-100 rounded-lg">
              <TrendingUp className="h-6 w-6 text-red-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Readings</p>
              <p className="text-3xl font-bold text-gray-900 mt-2">{stats.total_readings}</p>
            </div>
            <div className="p-3 bg-purple-100 rounded-lg">
              <Calendar className="h-6 w-6 text-purple-600" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Glucose Trends Chart */}
        <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Recent Glucose Trends</h2>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={400}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis domain={[50, 300]} />
                <Tooltip 
                  formatter={(value) => [`${value} mg/dL`, 'Glucose Level']}
                  labelFormatter={(label) => `Time: ${label}`}
                />
                <Line 
                  type="monotone" 
                  dataKey="glucose" 
                  stroke="#3B82F6" 
                  strokeWidth={3}
                  dot={{ fill: '#3B82F6', strokeWidth: 2, r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-96 flex items-center justify-center text-gray-500">
              <div className="text-center">
                <Activity className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                <p>No readings data available</p>
                <p className="text-sm">Patient hasn't recorded any readings yet</p>
              </div>
            </div>
          )}
        </div>

        {/* Recent Alerts */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900">Recent Alerts</h2>
            <AlertTriangle className="h-5 w-5 text-yellow-500" />
          </div>
          
          {recentAlerts.length > 0 ? (
            <div className="space-y-4">
              {recentAlerts.map((alert, index) => (
                <div 
                  key={index}
                  className={`p-4 rounded-lg border ${getAlertColor(alert.alert_type)}`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="font-medium">{alert.message}</p>
                      <div className="flex items-center mt-2 text-sm opacity-75">
                        <Calendar className="h-4 w-4 mr-1" />
                        {format(new Date(alert.created_at), 'MMM dd, HH:mm')}
                      </div>
                    </div>
                    <div className={`px-2 py-1 rounded text-xs font-medium ${
                      alert.alert_type === 'critical' 
                        ? 'bg-red-100 text-red-800' 
                        : alert.alert_type === 'high'
                        ? 'bg-orange-100 text-orange-800'
                        : 'bg-yellow-100 text-yellow-800'
                    }`}>
                      {alert.alert_type.toUpperCase()}
                    </div>
                  </div>
                  {alert.acknowledged && (
                    <div className="mt-2 text-sm text-green-600">
                      ✓ Acknowledged
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <p className="text-gray-500">No recent alerts</p>
              <p className="text-sm text-gray-400">Patient's glucose levels are within normal ranges</p>
            </div>
          )}
        </div>
      </div>

      {/* Recent Readings Table */}
      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-200">
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">Recent Readings</h2>
        </div>
        
        {readings.length === 0 ? (
          <div className="p-8 text-center">
            <Activity className="h-12 w-12 mx-auto mb-4 text-gray-300" />
            <p className="text-gray-500">No readings found</p>
            <p className="text-sm text-gray-400">Patient hasn't recorded any readings in this timeframe</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Date & Time
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Glucose Level
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Context
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Additional Info
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Notes
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {readings.slice(0, 10).map((reading) => (
                  <tr key={reading.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {format(new Date(reading.timestamp), 'MMM dd, yyyy HH:mm')}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`text-lg font-semibold ${getGlucoseColor(reading.glucose_level)}`}>
                        {reading.glucose_level} mg/dL
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="inline-flex px-2 py-1 text-xs font-medium rounded-full bg-blue-100 text-blue-800">
                        {reading.context.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      <div className="space-y-1">
                        {reading.medication_taken && (
                          <div className="flex items-center text-green-600">
                            <span className="w-2 h-2 bg-green-500 rounded-full mr-2"></span>
                            Medication taken
                          </div>
                        )}
                        {reading.carbs_consumed > 0 && (
                          <div>Carbs: {reading.carbs_consumed}g</div>
                        )}
                        {reading.exercise_duration > 0 && (
                          <div>Exercise: {reading.exercise_duration}min</div>
                        )}
                        {reading.stress_level && (
                          <div>Stress: {reading.stress_level}/10</div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500 max-w-xs truncate">
                      {reading.notes || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Patient Information */}
      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Patient Information</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {patient.date_of_birth && (
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Date of Birth</label>
              <p className="text-lg text-gray-900">
                {format(new Date(patient.date_of_birth), 'MMM dd, yyyy')}
              </p>
            </div>
          )}
          
          {patient.emergency_contact_name && (
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Emergency Contact</label>
              <p className="text-lg text-gray-900">{patient.emergency_contact_name}</p>
              {patient.emergency_contact_phone && (
                <p className="text-sm text-gray-600">{patient.emergency_contact_phone}</p>
              )}
            </div>
          )}
          
          <div>
            <label className="block text-sm font-medium text-gray-500 mb-1">Patient Since</label>
            <p className="text-lg text-gray-900">
              {format(new Date(patient.created_at), 'MMM dd, yyyy')}
            </p>
          </div>
          
          {patient.last_login_at && (
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Last Login</label>
              <p className="text-lg text-gray-900">
                {format(new Date(patient.last_login_at), 'MMM dd, yyyy HH:mm')}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}