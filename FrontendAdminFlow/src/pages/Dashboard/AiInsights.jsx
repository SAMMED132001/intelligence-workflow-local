// frontend/src/pages/AiInsights.jsx
import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import toast from '../../components/toast';
import {
  Brain,
  Save,
  Zap,
  TrendingUp,
  Clock,
  Sliders,
  Shield,
  Tag,
  RefreshCcw,
  ArrowRight,
  CheckCircle,
  XCircle,
  AlertCircle
} from "lucide-react";
import api from '../../utils/axiosConfig';

const AiInsights = () => {
  // ============ STATE ============
  const [originalSettings, setOriginalSettings] = useState({
    ai_enabled: true,
    auto_assignment: true,
    learning_enabled: true,
    priority_based_routing: true,
    confidence_threshold: 80
  });
  
  const [settings, setSettings] = useState({
    ai_enabled: true,
    auto_assignment: true,
    learning_enabled: true,
    priority_based_routing: true,
    confidence_threshold: 80
  });
  
  const [stats, setStats] = useState({
    assignments_today: 0,
    avg_confidence: 0,
    time_saved: "0h",
    active_today: 0,
    resolved_today: 0,
    time_saved_breakdown: {
      total_assignments: 0,
      minutes_per_assignment: 5,
      total_minutes: 0,
      total_hours: 0
    }
  });
  
  const [routingRules, setRoutingRules] = useState([]);
  const [agentPerformance, setAgentPerformance] = useState([]);
  const [routingLogic, setRoutingLogic] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  
  // ============ HANDLER FUNCTIONS ============
  
  const handleSettingChange = (field, value) => {
    // Update local state immediately for UI responsiveness
    const updatedSettings = { ...settings, [field]: value };
    setSettings(updatedSettings);
    
    // Check if changes were made
    if (JSON.stringify(updatedSettings) !== JSON.stringify(originalSettings)) {
      setHasUnsavedChanges(true);
    } else {
      setHasUnsavedChanges(false);
    }
  };

  const handleSaveSettings = async () => {
    try {
      const response = await api.put('/ai/settings', settings);
      
      // Update original settings after successful save
      setOriginalSettings({ ...settings });
      setHasUnsavedChanges(false);
      
      toast.success('Settings saved successfully! 🎉');
    } catch (error) {
      console.error('Error saving settings:', error);
      
      // Revert to original settings on error
      setSettings({ ...originalSettings });
      setHasUnsavedChanges(false);
      toast.error('Failed to save settings. Please try again.');
    }
  };

  // Warn before leaving with unsaved changes
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = 'You have unsaved changes. Are you sure you want to leave?';
      }
    };
    
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const handleRetrainModel = async () => {
    try {
      toast.loading('Retraining model... ⏳');
      
      const response = await api.post('/admin/ai-insights/retrain');
      
      toast.dismiss();
      toast.success(response.data.message || 'Model retrained successfully! 🎉');
      
      // Refresh routing logic after retrain
      await fetchRoutingLogic();
      await fetchStats();
    } catch (error) {
      console.error('Error retraining model:', error);
      toast.dismiss();
      toast.error('Failed to retrain model. Please try again.');
    }
  };

  // ============ API FUNCTIONS ============
  
  const fetchStats = async () => {
    try {
      // Use v2 stats endpoint for better data
      const response = await api.get('/admin/ai-insights/stats-v2');
      setStats(response.data);
    } catch (error) {
      console.error('Error fetching stats:', error);
      // Fallback to original endpoint
      try {
        const fallbackResponse = await api.get('/admin/ai-insights/stats');
        setStats(fallbackResponse.data);
      } catch (fallbackError) {
        console.error('Error fetching stats (fallback):', fallbackError);
      }
    }
  };

  const fetchSettings = async () => {
    try {
      const response = await api.get('/ai/settings');
      const data = response.data;
      
      const newSettings = {
        ai_enabled: data.ai_enabled,
        auto_assignment: data.auto_assignment,
        learning_enabled: data.learning_enabled,
        priority_based_routing: data.priority_based_routing,
        confidence_threshold: data.confidence_threshold || 80
      };
      
      setSettings(newSettings);
      setOriginalSettings(newSettings);
      setHasUnsavedChanges(false);
    } catch (error) {
      console.error('Error fetching settings:', error);
    }
  };

  const fetchRoutingRules = async () => {
    try {
      const response = await api.get('/admin/ai-insights/rules');
      setRoutingRules(response.data);
    } catch (error) {
      console.error('Error fetching routing rules:', error);
    }
  };

  const fetchAgentPerformance = async () => {
    try {
      const response = await api.get('/admin/ai-insights/agent-performance');
      setAgentPerformance(response.data);
    } catch (error) {
      console.error('Error fetching agent performance:', error);
    }
  };

  const fetchRoutingLogic = async () => {
    try {
      // Use the corrected v2 endpoint
      const response = await api.get('/admin/ai-insights/routing-logic-v2');
      if (response.data && response.data.length > 0) {
        setRoutingLogic(response.data);
      } else {
        setRoutingLogic([]);
      }
    } catch (error) {
      console.error('Error fetching routing logic:', error);
      // Fallback to original endpoint
      try {
        const fallbackResponse = await api.get('/admin/ai-insights/routing-logic');
        if (fallbackResponse.data && fallbackResponse.data.length > 0) {
          setRoutingLogic(fallbackResponse.data);
        }
      } catch (fallbackError) {
        console.error('Error fetching routing logic (fallback):', fallbackError);
        setRoutingLogic([]);
      }
    }
  };

  const fetchAllData = async () => {
    setLoading(true);
    try {
      await Promise.all([
        fetchStats(),
        fetchSettings(),
        fetchRoutingRules(),
        fetchAgentPerformance(),
        fetchRoutingLogic()
      ]);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Load data on component mount
  useEffect(() => {
    fetchAllData();
    
    // Refresh data every 60 seconds
    const interval = setInterval(() => {
      fetchStats();
      fetchRoutingLogic();
    }, 60000);
    
    return () => clearInterval(interval);
  }, []);

  // ============ RENDER HELPERS ============

  const containerVariants = {
    hidden: {
      opacity: 0,
    },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.12,
      },
    },
  };

  const itemVariants = {
    hidden: {
      opacity: 0,
      y: 30,
    },
    show: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.6,
        ease: "easeOut",
      },
    },
  };

  const getCategoryColor = (category) => {
    const colors = {
      'Bug Report': 'text-red-600 bg-red-100 dark:text-red-400 dark:bg-red-900/30',
      'Account Access': 'text-blue-600 bg-blue-100 dark:text-blue-400 dark:bg-blue-900/30',
      'Performance': 'text-orange-600 bg-orange-100 dark:text-orange-400 dark:bg-orange-900/30',
      'Feature Request': 'text-emerald-600 bg-emerald-100 dark:text-emerald-400 dark:bg-emerald-900/30',
      'Security': 'text-purple-600 bg-purple-100 dark:text-purple-400 dark:bg-purple-900/30',
      'Integration': 'text-indigo-600 bg-indigo-100 dark:text-indigo-400 dark:bg-indigo-900/30',
      'Billing': 'text-orange-600 bg-orange-100 dark:text-orange-400 dark:bg-orange-900/30',
      'Mobile App': 'text-pink-600 bg-pink-100 dark:text-pink-400 dark:bg-pink-900/30',
    };
    return colors[category] || 'text-gray-600 bg-gray-100 dark:text-gray-400 dark:bg-gray-800';
  };

  const getConfidenceColor = (score) => {
    if (score >= 90) return "text-emerald-500";
    if (score >= 80) return "text-orange-500";
    return "text-red-500";
  };

  const getConfidenceBgColor = (score) => {
    if (score >= 90) return "bg-emerald-500";
    if (score >= 80) return "bg-orange-500";
    return "bg-red-500";
  };

  const renderRoutingRow = (row, idx, isLast = false) => (
    <motion.div
      key={idx}
      initial={{ opacity: 0, x: -20 }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true }}
      transition={{
        duration: 0.4,
        delay: idx * 0.08,
      }}
      whileHover={{
        x: 8,
        backgroundColor: "rgba(59,130,246,0.04)",
      }}
      className={`flex items-start flex-wrap sm:flex-nowrap py-4 border-b border-gray-100 dark:border-gray-800/50 ${isLast ? 'last:border-0' : ''}`}
    >
      <div className="w-full sm:w-[170px] flex items-center justify-between sm:justify-start gap-4 shrink-0 pt-0.5 mb-2 sm:mb-0">
        <span className={`inline-flex items-center justify-center px-3 py-1 rounded-full text-[12px] font-bold ${row.catColor}`}>
          {row.category}
        </span>
        <ArrowRight size={16} strokeWidth={2} className="text-gray-300 dark:text-gray-600 shrink-0 hidden sm:block" />
      </div>

      <div className="flex-1 min-w-0 ml-0 sm:ml-2">

  <div className="flex items-center gap-2 flex-wrap">

    <h4 className="text-[14px] font-semibold text-gray-900 dark:text-white">
      {row.agent}
    </h4>

    {row.learned && (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400">
        <Brain size={11} />
        Learned
      </span>
    )}

  </div>

  <p className="text-[12px] text-gray-500 dark:text-gray-400 mt-0.5 truncate">
    {row.desc}
  </p>

  {row.learned && row.originalAgent && (
    <p className="text-[11px] text-purple-500 dark:text-purple-400 mt-1 truncate">
      Originally recommended:{" "}
      <span className="font-medium">
        {row.originalAgent}
      </span>
    </p>
  )}

  {row.learned && row.feedbackCount > 0 && (
    <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-0.5">
      Learned from {row.feedbackCount} manual reassignment
      {row.feedbackCount !== 1 ? "s" : ""}
    </p>
  )}

</div>

{row.learned && row.feedbackCount > 0 && (
  <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-0.5">
    Learned from {row.feedbackCount} manual reassignment
    {row.feedbackCount !== 1 ? "s" : ""}
  </p>
)}

      <div className="w-full sm:w-[130px] flex flex-col shrink-0 ml-auto mt-3 sm:mt-0">
        <div className="flex items-center justify-between w-full mb-1.5">
          <span className="text-[12px] text-gray-400">Confidence</span>
          <span className={`text-[13px] font-bold ${getConfidenceColor(row.confidence)}`}>
            {row.confidence}%
          </span>
        </div>
        <div className="w-full h-[5px] bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full ${getConfidenceBgColor(row.confidence)}`}
            style={{ width: `${row.confidence}%` }}
          />
        </div>
        {row.resolvedCount > 0 && (
          <div className="flex items-center gap-1 mt-2 justify-end">
            <CheckCircle size={11} className="text-emerald-500 shrink-0" />
            <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              {row.resolvedCount} resolved
            </span>
          </div>
        )}
      </div>
    </motion.div>
  );

  
const displayRoutingLogic = routingLogic.length > 0
  ? routingLogic.map(item => ({
      category: item.category,
      catColor: getCategoryColor(item.category),

      agent: item.recommended_agent,

      originalAgent:
        item.original_recommended_agent || null,

      confidence:
        Number(item.confidence || 0),

      desc:
        item.reason ||
        `Based on ${item.total_assignments || 0} assignments`,

      feedbackCount:
        Number(item.feedback_learnings || 0),

      resolvedCount:
        Number(item.resolved_count || 0),

      learned:
        Boolean(item.learned_from_feedback),

      assignmentMethod:
        item.assignment_method || "AI"
    }))
  : [];

  return (
    <div
      className="flex flex-col h-full w-full overflow-y-auto bg-[#F4F7FE] dark:bg-[#0F172A] px-0 sm:px-0 md:px-0 xl:px-0 2xl:px-0 3xl:px-0 py-0 font-['Inter']"
      style={{
        scrollBehavior: "smooth",
        scrollbarWidth: "none",
        msOverflowStyle: "none",
      }}
    >
      {/* Header */}
      <div className="w-full flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8">
        <div>
          <div className="flex items-center gap-3">
            <Brain size={32} className="text-blue-600" />
            <h1 className="text-[28px] font-bold text-gray-900 dark:text-white">AI Insights</h1>
            {hasUnsavedChanges && (
              <span className="text-xs text-amber-600 bg-amber-100 dark:bg-amber-900/30 dark:text-amber-400 px-2 py-1 rounded-full">
                Unsaved changes
              </span>
            )}
          </div>
          <p className="text-gray-500 dark:text-gray-400 mt-1 text-[15px]">
            Configure AI-powered ticket routing, assignment logic, and confidence thresholds
          </p>
        </div>
        <div className="flex gap-3 w-full md:w-auto">
          <motion.button
            whileHover={{ scale: 0.95 }}
            whileTap={{ scale: 0.85 }}
            onClick={handleRetrainModel}
            className="w-full md:w-auto flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-700 text-white px-5 py-2.5 rounded-lg font-medium transition-colors shadow-sm shadow-purple-500/30"
          >
            <RefreshCcw size={18} />
            Retrain Model
          </motion.button>
          <motion.button
            whileHover={{ scale: 0.95 }}
            whileTap={{ scale: 0.85 }}
            onClick={handleSaveSettings}
            disabled={!hasUnsavedChanges}
            className={`w-full md:w-auto flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg font-medium transition-colors shadow-sm ${
              hasUnsavedChanges 
                ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/30' 
                : 'bg-gray-300 dark:bg-gray-700 text-gray-500 dark:text-gray-400 cursor-not-allowed'
            }`}
          >
            <Save size={18} />
            Save Settings
          </motion.button>
        </div>
      </div>
      
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
          <span className="ml-3 text-gray-500 dark:text-gray-400">Loading AI insights...</span>
        </div>
      ) : (
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="flex flex-col gap-8 w-full min-w-0"
        >
          {/* Top Section - AI Assignment Engine */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-gradient-to-br from-indigo-50/80 to-blue-50/50 border-2 border-blue-500 rounded-2xl p-6 dark:from-[#1E293B] dark:to-[#0F172A] dark:border-blue-500"
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between mb-8 gap-6 sm:gap-0">
              <div className="flex items-center gap-4">
                <div className="w-[48px] h-[48px] sm:w-[52px] sm:h-[52px] rounded-2xl bg-gradient-to-br from-fuchsia-500 to-purple-600 flex items-center justify-center shadow-lg shadow-purple-500/30 shrink-0">
                  <Brain size={24} className="text-white sm:w-7 sm:h-7" />
                </div>
                <div>
                  <h2 className="text-[18px] sm:text-[20px] font-semibold text-gray-900 dark:text-white">AI Assignment Engine</h2>
                  <p className="text-[13px] sm:text-[14px] text-gray-500 dark:text-gray-400 mt-1">
                    {settings.ai_enabled ? 'AI is actively analyzing and routing tickets to optimal agents' : 'AI engine is currently disabled'}
                  </p>
                </div>
              </div>

              <button
                onClick={() => handleSettingChange('ai_enabled', !settings.ai_enabled)}
                className={`w-[52px] h-[30px] rounded-full p-1 transition-colors duration-300 ease-in-out shrink-0 self-end sm:self-start ${
                  settings.ai_enabled ? 'bg-blue-500' : 'bg-gray-300 dark:bg-gray-600'
                }`}
              >
                <div className={`w-6 h-6 bg-white rounded-full shadow-md transform transition-transform duration-300 ease-in-out ${
                  settings.ai_enabled ? 'translate-x-[22px]' : 'translate-x-0'
                }`} />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
              <motion.div
                whileHover={{ y: -6, scale: 1.03 }}
                transition={{ type: "spring", stiffness: 300 }}
                className="bg-white dark:bg-[#1E293B] rounded-xl p-4 md:p-5 flex flex-col items-center justify-center shadow-sm"
              >
                <Zap size={22} className="text-blue-500 mb-2" />
                <span className="text-[20px] md:text-[24px] font-bold text-gray-900 dark:text-white">
                  {stats.assignments_today || 0}
                </span>
                <span className="text-[11px] md:text-[13px] text-gray-500 dark:text-gray-400 mt-1 text-center">Assignments today</span>
                
              </motion.div>
              
              <motion.div 
                whileHover={{ y: -6, scale: 1.03 }}
                transition={{ type: "spring", stiffness: 300 }}
                className="bg-white dark:bg-[#1E293B] rounded-xl p-4 md:p-5 flex flex-col items-center justify-center shadow-sm"
                title="Average of each category's current recommended-agent confidence, as shown per row in AI Routing Logic below. Categories with no assignment history are excluded."
              >
                <TrendingUp size={22} className="text-blue-500 mb-2" />
                <span className="text-[20px] md:text-[24px] font-bold text-gray-900 dark:text-white">
                  {stats.avg_confidence || 0}%
                </span>
                <span className="text-[11px] md:text-[13px] text-gray-500 dark:text-gray-400 mt-1 text-center">Avg confidence</span>

                
                {routingLogic.filter(r => r.has_history === false).length > 0 && (
                  <span className="text-[9px] text-gray-400 dark:text-gray-600 mt-1 text-center leading-tight">
                    Excludes {routingLogic.filter(r => r.has_history === false).length} categor
                    {routingLogic.filter(r => r.has_history === false).length !== 1 ? 'ies' : 'y'} with no assignment history
                  </span>
                )}
              </motion.div>
              
              <motion.div 
                whileHover={{ y: -6, scale: 1.03 }}
                transition={{ type: "spring", stiffness: 300 }}
                className="bg-white dark:bg-[#1E293B] rounded-xl p-4 md:p-5 flex flex-col items-center justify-center shadow-sm"
                title={stats.time_saved_breakdown?.calculation || ''}
              >
                <Clock size={22} className="text-blue-500 mb-2" />
                <span className="text-[20px] md:text-[24px] font-bold text-gray-900 dark:text-white">
                  {stats.time_saved || '0h'}
                </span>
                <span className="text-[11px] md:text-[13px] text-gray-500 dark:text-gray-400 mt-1 text-center">Time saved</span>

                
                {stats.time_saved_breakdown?.total_assignments > 0 ? (
                  <>
                    <span className="text-[10px] text-gray-400 dark:text-gray-500 mt-1 text-center">
                      {stats.time_saved_breakdown.total_assignments} × {stats.time_saved_breakdown.minutes_per_assignment}min (est.)
                    </span>
                    <span className="text-[9px] text-gray-400 dark:text-gray-600 mt-0.5 text-center leading-tight">
                      Estimated time per assignment, not measured per ticket
                    </span>
                  </>
                ) : (
                  <span className="text-[10px] text-gray-400 dark:text-gray-500 mt-1 text-center">
                    No AI assignments yet
                  </span>
                )}
              </motion.div>
              
              <motion.div 
                whileHover={{ y: -6, scale: 1.03 }}
                transition={{ type: "spring", stiffness: 300 }}
                className="bg-white dark:bg-[#1E293B] rounded-xl p-4 md:p-5 flex flex-col items-center justify-center shadow-sm"
              >
                <Shield size={22} className="text-blue-500 mb-2" />
                <span className="text-[20px] md:text-[24px] font-bold text-gray-900 dark:text-white">
                  {settings.confidence_threshold || 80}%
                </span>
                <span className="text-[11px] md:text-[13px] text-gray-500 dark:text-gray-400 mt-1 text-center">Threshold</span>

              </motion.div>
            </div>
          </motion.div>

          {/* Middle Section - Two Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 2xl:gap-10 gap-6">
            {/* Configuration */}
            <motion.div
              variants={itemVariants}
              whileHover={{ y: -6 }}
              transition={{ delay: 0.1 }}
              className="bg-white dark:bg-[#1E293B] border border-gray-100 dark:border-gray-800 rounded-2xl p-6 shadow-sm"
            >
              <div className="flex items-center gap-3 mb-6">
                <Sliders size={20} className="text-blue-500" />
                <h3 className="text-[18px] font-semibold text-gray-900 dark:text-white">Configuration</h3>
              </div>

              <div className="flex flex-col gap-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-[15px] font-medium text-gray-900 dark:text-white">Auto-Assignment</h4>
                    <p className="text-[13px] text-gray-500 mt-0.5">Automatically assign tickets above confidence threshold</p>
                  </div>
                  <button
                    onClick={() => handleSettingChange('auto_assignment', !settings.auto_assignment)}
                    className={`w-[48px] h-[28px] rounded-full p-1 transition-colors duration-300 shrink-0 ${
                      settings.auto_assignment ? 'bg-blue-500' : 'bg-gray-300 dark:bg-gray-600'
                    }`}
                  >
                    <div className={`w-[20px] h-[20px] bg-white rounded-full shadow-sm transform transition-transform duration-300 ${
                      settings.auto_assignment ? 'translate-x-[20px]' : 'translate-x-0'
                    }`} />
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-[15px] font-medium text-gray-900 dark:text-white">Learn from Feedback</h4>
                    <p className="text-[13px] text-gray-500 mt-0.5">Improve model using agent reassignments and CSAT scores</p>
                  </div>
                  <button
                    onClick={() => handleSettingChange('learning_enabled', !settings.learning_enabled)}
                    className={`w-[48px] h-[28px] rounded-full p-1 transition-colors duration-300 shrink-0 ${
                      settings.learning_enabled ? 'bg-blue-500' : 'bg-gray-300 dark:bg-gray-600'
                    }`}
                  >
                    <div className={`w-[20px] h-[20px] bg-white rounded-full shadow-sm transform transition-transform duration-300 ${
                      settings.learning_enabled ? 'translate-x-[20px]' : 'translate-x-0'
                    }`} />
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-[15px] font-medium text-gray-900 dark:text-white">Priority-Based Routing</h4>
                    <p className="text-[13px] text-gray-500 mt-0.5">Apply different routing rules per ticket priority level</p>
                  </div>
                  <button
                    onClick={() => handleSettingChange('priority_based_routing', !settings.priority_based_routing)}
                    className={`w-[48px] h-[28px] rounded-full p-1 transition-colors duration-300 shrink-0 ${
                      settings.priority_based_routing ? 'bg-blue-500' : 'bg-gray-300 dark:bg-gray-600'
                    }`}
                  >
                    <div className={`w-[20px] h-[20px] bg-white rounded-full shadow-sm transform transition-transform duration-300 ${
                      settings.priority_based_routing ? 'translate-x-[20px]' : 'translate-x-0'
                    }`} />
                  </button>
                </div>

                <div className="mt-2 pt-6 border-t border-gray-100 dark:border-gray-800">
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h4 className="text-[15px] font-medium text-gray-900 dark:text-white">Confidence Threshold</h4>
                      <p className="text-[13px] text-gray-500 mt-0.5">Min confidence for auto-assignment</p>
                    </div>
                    <span className="text-[20px] font-bold text-blue-500">{settings.confidence_threshold}%</span>
                  </div>

                  <div className="relative w-full h-[6px] bg-[#E2E8F0] dark:bg-gray-700 rounded-full mt-4 mb-3">
                    <input
                      type="range"
                      min="50"
                      max="99"
                      value={settings.confidence_threshold}
                      onChange={(e) => handleSettingChange('confidence_threshold', parseInt(e.target.value))}
                      className="absolute top-[-7px] left-0 w-full h-5 opacity-0 cursor-pointer z-10"
                    />
                    <div
                      className="absolute top-[-5px] w-4 h-4 bg-[#3B82F6] rounded-full shadow-sm cursor-pointer pointer-events-none"
                      style={{ left: `calc(${((settings.confidence_threshold - 50) / 49) * 100}% - 8px)` }}
                    />
                  </div>

                  <div className="flex justify-between text-[14px] text-[#94A3B8] dark:text-gray-400">
                    <span>50% (permissive)</span>
                    <span>99% (strict)</span>
                  </div>
                </div>

                <div className={`rounded-xl p-4 flex items-center gap-3 ${
                  settings.confidence_threshold >= 80 
                    ? 'bg-green-50 dark:bg-green-900/20' 
                    : settings.confidence_threshold >= 70
                    ? 'bg-yellow-50 dark:bg-yellow-900/20'
                    : 'bg-red-50 dark:bg-red-900/20'
                }`}>
                  {settings.confidence_threshold >= 80 ? (
                    <CheckCircle size={20} className="text-green-500 shrink-0" />
                  ) : settings.confidence_threshold >= 70 ? (
                    <AlertCircle size={20} className="text-yellow-500 shrink-0" />
                  ) : (
                    <XCircle size={20} className="text-red-500 shrink-0" />
                  )}
                  <span className={`text-[12px] ${
                    settings.confidence_threshold >= 80 
                      ? 'text-green-700 dark:text-green-400' 
                      : settings.confidence_threshold >= 70
                      ? 'text-yellow-700 dark:text-yellow-400'
                      : 'text-red-700 dark:text-red-400'
                  }`}>
                    {settings.confidence_threshold >= 80 
                      ? 'Strict — only high-confidence tickets auto-routed' 
                      : settings.confidence_threshold >= 70
                      ? 'Balanced — most tickets auto-routed, ambiguous go to queue'
                      : 'Permissive — most tickets auto-routed, higher risk of misassignment'}
                  </span>
                </div>
              </div>
            </motion.div>

            {/* Priority Routing Rules */}
            <motion.div
              variants={itemVariants}
              whileHover={{ y: -4 }}
              transition={{ delay: 0.2 }}
              className="bg-white dark:bg-[#1E293B] border border-gray-100 dark:border-gray-800 rounded-2xl p-6 shadow-sm flex flex-col"
            >
              <div className="flex items-center gap-3 mb-6">
                <Shield size={20} className="text-blue-500" />
                <h3 className="text-[18px] font-semibold text-gray-900 dark:text-white">Priority Routing Rules</h3>
                <span className={`text-[10px] px-2 py-0.5 rounded-full ${
                  settings.priority_based_routing 
                    ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' 
                    : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'
                }`}>
                  {settings.priority_based_routing ? 'Active' : 'Disabled'}
                </span>
              </div>

              <div className="flex flex-col gap-4 flex-1">
                {routingRules.length > 0 ? (
                  routingRules.map((rule, idx) => {
                    const priorityColors = {
                      'Critical': 'bg-red-500',
                      'High': 'bg-orange-500',
                      'Medium': 'bg-blue-500',
                      'Low': 'bg-emerald-500'
                    };
                    const priorityDot = priorityColors[rule.priority] || 'bg-gray-500';
                    
                    return (
                      <div key={idx} className={`flex items-start gap-4 p-4 rounded-xl ${
                        settings.priority_based_routing 
                          ? 'bg-gray-50/50 dark:bg-gray-800/30' 
                          : 'bg-gray-50/30 dark:bg-gray-800/20 opacity-60'
                      }`}>
                        <div className={`w-2.5 h-2.5 rounded-full ${priorityDot} mt-1.5 shrink-0`} />
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <span className="text-[14px] font-semibold text-gray-900 dark:text-white">{rule.priority}</span>
                            {rule.auto_assign && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400 uppercase tracking-wide">
                                Auto
                              </span>
                            )}
                            <span className="text-[10px] text-gray-400">
                              SLA: {rule.sla_hours}h
                            </span>
                          </div>
                          <p className="text-[13px] text-gray-500 dark:text-gray-400">
                            {rule.auto_assign 
                              ? `Auto-assign to ${rule.queue_type || 'available'} queue` 
                              : `Auto assignment required - ${rule.queue_type || 'standard'} queue`}
                          </p>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="flex flex-col items-center justify-center py-8 text-center">
                    <Shield size={32} className="text-gray-300 dark:text-gray-600 mb-3" />
                    <p className="text-gray-500 dark:text-gray-400">No routing rules configured</p>
                    <p className="text-xs text-gray-400 mt-1">Default rules will be used</p>
                  </div>
                )}
              </div>
            </motion.div>
          </div>

          {/* Bottom Section - AI Routing Logic */}
          <motion.div
            variants={itemVariants}
            whileHover={{ y: -4 }}
            transition={{ delay: 0.3 }}
            className="bg-white dark:bg-[#1E293B] border border-gray-100 dark:border-gray-800 rounded-2xl p-6 shadow-sm mb-10"
          >
            <div className="flex items-start sm:items-center justify-between flex-col sm:flex-row gap-4 mb-4">
              <div className="flex items-start gap-3">
                <Tag size={20} className="text-blue-500 mt-0.5 sm:mt-0" />
                <div>
                  <h3 className="text-[18px] font-semibold text-gray-900 dark:text-white leading-tight">AI Routing Logic</h3>
                  <p className="text-[13px] text-gray-500 dark:text-gray-400 mt-1">
                    Recommended agent per ticket category with confidence scores
                    <span className="text-[11px] text-gray-400 ml-2">
                      
                      ({new Set(routingLogic.map(r => r.category)).size} categories)
                    </span>
                  </p>
                </div>
              </div>
              <button
                onClick={handleRetrainModel}
                className="flex items-center gap-1.5 text-[13px] font-medium text-purple-600 hover:text-purple-700 dark:text-purple-400 transition-colors shrink-0"
              >
                Retrain model <RefreshCcw size={14} />
              </button>
            </div>

            {displayRoutingLogic.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="w-16 h-16 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-4">
                  <Tag size={28} className="text-gray-400" />
                </div>
                <h4 className="text-lg font-semibold text-gray-600 dark:text-gray-400">No AI Routing Data Yet</h4>
                <p className="text-sm text-gray-500 dark:text-gray-500 mt-2 max-w-md">
                  Run workflows with AI nodes to generate routing recommendations. 
                  Data will appear here once tickets are processed by the AI engine.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 2xl:grid-cols-2 2xl:gap-x-12">
                <div className="flex flex-col">
                  {displayRoutingLogic.slice(0, 4).map((row, idx) => renderRoutingRow(row, idx, idx === 3))}
                </div>
                <div className="flex flex-col">
                  {displayRoutingLogic.slice(4).map((row, idx) => renderRoutingRow(row, idx, idx === 3))}
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </div>
  );
};

export default AiInsights;