import { zodResolver } from '@hookform/resolvers/zod';
import { format } from 'date-fns';
import { Activity, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { z } from 'zod';
import { readingsService } from '../utils/api';

const readingSchema = z.object({
  glucose_level: z.number().min(20).max(800),
  timestamp: z.string(),
  context: z.enum(['fasting', 'pre_meal', 'post_meal', 'bedtime', 'other']),
  notes: z.string().optional(),
  medication_taken: z.boolean().optional(),
  carbs_consumed: z.number().min(0).max(500).optional(),
  exercise_duration: z.number().min(0).max(480).optional(),
  stress_level: z.number().min(1).max(10).optional(),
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

export default function Readings() {
  const [readings, setReadings] = useState<Reading[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    context: '',
    search: '',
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
      console.error('Failed to load readings:', error);
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (data: ReadingForm) => {
    try {
      await readingsService.create({
        ...data,
        timestamp: new Date(data.timestamp).toISOString(),
      });

      toast.success('Reading recorded successfully!');
      reset();
      setShowAddForm(false);
      loadReadings();
    } catch (error) {
      console.error('Failed to create reading:', error);
    }
  };

  const getContextColor = (context: string) => {
    const colors = {
      fasting: 'bg-blue-100 text-blue-800',
      pre_meal: 'bg-yellow-100 text-yellow-800',
      post_meal: 'bg-green-100 text-green-800',
      bedtime: 'bg-purple-100 text-purple-800',
      other: 'bg-gray-100 text-gray-800',
    };
    return colors[context as keyof typeof colors] || colors.other;
  };

  const getGlucoseColor = (level: number) => {
    if (level < 70) return 'text-yellow-600';
    if (level > 180) return 'text-red-600';
    return 'text-green-600';
  };

  const contextLabels = {
    fasting: 'Fasting',
    pre_meal: 'Before Meal',
    post_meal: 'After Meal',
    bedtime: 'Bedtime',
    other: 'Other',
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Glucose Readings</h1>
          <p className="text-gray-600 mt-2">Track and manage your glucose measurements</p>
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
            <label className="block text-sm font-medium text-gray-700 mb-2">Start Date</label>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">End Date</label>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Context</label>
            <select
              value={filters.context}
              onChange={(e) => setFilters({ ...filters, context: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">All Contexts</option>
              <option value="fasting">Fasting</option>
              <option value="pre_meal">Before Meal</option>
              <option value="post_meal">After Meal</option>
              <option value="bedtime">Bedtime</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              onClick={() => setFilters({ startDate: '', endDate: '', context: '', search: '' })}
              className="w-full px-4 py-2 text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
            >
              Clear Filters
            </button>
          </div>
        </div>
      </div>

      {/* Add Reading Modal */}
      {showAddForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-screen overflow-y-auto">
            <div className="p-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-6">Add New Reading</h2>

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Glucose Level (mg/dL) *
                    </label>
                    <input
                      {...register('glucose_level', { valueAsNumber: true })}
                      type="number"
                      min="20"
                      max="800"
                      className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                        errors.glucose_level ? 'border-red-300' : 'border-gray-300'
                      }`}
                      placeholder="Enter glucose level"
                    />
                    {errors.glucose_level && (
                      <p className="mt-1 text-sm text-red-600">{errors.glucose_level.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Date & Time *
                    </label>
                    <input
                      {...register('timestamp')}
                      type="datetime-local"
                      className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                        errors.timestamp ? 'border-red-300' : 'border-gray-300'
                      }`}
                    />
                    {errors.timestamp && (
                      <p className="mt-1 text-sm text-red-600">{errors.timestamp.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Context *
                    </label>
                    <select
                      {...register('context')}
                      className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                        errors.context ? 'border-red-300' : 'border-gray-300'
                      }`}
                    >
                      <option value="">Select context</option>
                      <option value="fasting">Fasting</option>
                      <option value="pre_meal">Before Meal</option>
                      <option value="post_meal">After Meal</option>
                      <option value="bedtime">Bedtime</option>
                      <option value="other">Other</option>
                    </select>
                    {errors.context && (
                      <p className="mt-1 text-sm text-red-600">{errors.context.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Carbs Consumed (g)
                    </label>
                    <input
                      {...register('carbs_consumed', { valueAsNumber: true })}
                      type="number"
                      min="0"
                      max="500"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="0"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Exercise Duration (minutes)
                    </label>
                    <input
                      {...register('exercise_duration', { valueAsNumber: true })}
                      type="number"
                      min="0"
                      max="480"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="0"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Stress Level (1-10)
                    </label>
                    <input
                      {...register('stress_level', { valueAsNumber: true })}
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
                      {...register('medication_taken')}
                      type="checkbox"
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="ml-2 text-sm text-gray-700">Medication taken</span>
                  </label>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Notes
                  </label>
                  <textarea
                    {...register('notes')}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Optional notes about this reading..."
                  />
                </div>

                <div className="flex justify-end space-x-4">
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    Save Reading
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
            <p className="text-sm text-gray-400">Start by adding your first glucose reading</p>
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
                {readings.map((reading) => (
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
                      <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getContextColor(reading.context)}`}>
                        {contextLabels[reading.context as keyof typeof contextLabels]}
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
    </div>
  );
}