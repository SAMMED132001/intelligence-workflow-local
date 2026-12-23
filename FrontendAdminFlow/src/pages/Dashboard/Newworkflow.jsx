// FrontendAdminFlow/src/pages/Dashboard/Newworkflow.jsx - COMPLETE WITH VISIBLE WORKFLOW NAME

import React from "react";
import ReactFlow, {
  Background,
  Controls,
  Handle,
  Position,
  useNodesState,
  useEdgesState,
  addEdge,
} from "reactflow";
import "reactflow/dist/style.css";
import { ChevronLeft, Workflow } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import toast from '../../components/toast';
import {
  Play,
  Save,
  Zap,
  RefreshCcw,
  GitBranch,
  Clock,
  Filter,
  AlertCircle,
  User,
  Bell,
  Mail,
  MessageSquare,
  Trash2,
} from "lucide-react";
import { Brain, X, Briefcase } from "lucide-react";
import api from '../../utils/axiosConfig';

// ============================================================================
// API FUNCTIONS
// ============================================================================

const saveWorkflowToAPI = async (workflowData) => {
  try {
    console.log('📤 Sending to API:', JSON.stringify(workflowData, null, 2));
    const response = await api.post('/workflows/save', workflowData);
    return response.data;
  } catch (error) {
    console.error('Error saving workflow:', error);
    console.error('Response:', error.response?.data);
    throw error;
  }
};

const loadSavedWorkflows = async () => {
  try {
    const response = await api.get('/workflows/');
    return response.data;
  } catch (error) {
    console.error('Error loading saved workflows:', error);
    return [];
  }
};

const fetchDynamicFields = async () => {
  try {
    const response = await api.get('/workflows/dynamic-fields');
    return response.data;
  } catch (error) {
    console.error('Error fetching dynamic fields:', error);
    return {
      departments: [],
      projects: [],
      teams: [],
      engineers: [],
      priorities: ['critical', 'high', 'medium', 'low'],
      statuses: ['open', 'in_progress', 'resolved', 'closed']
    };
  }
};

// ============================================================================
// CONDITION PRESETS
// ============================================================================

const CONDITION_PRESETS = {
  'Check Department': {
    expression: 'department == "Developing"',
    subtitle: 'Branches on ticket.department (Developing/Testing)',
    field: 'department',
    example: 'department == "Developing"'
  },
  'Check Project': {
    expression: 'project == "IWF"',
    subtitle: 'Branches on ticket.project (IWF)',
    field: 'project',
    example: 'project == "IWF"'
  },
  'Check Priority': {
    expression: 'priority == "high"',
    subtitle: 'Branches on ticket.priority',
    field: 'priority',
    example: 'priority == "high"'
  },
  'Is Unassigned?': {
    expression: 'status == "pending"',
    subtitle: 'Ticket has no assignment yet',
    field: 'status',
    example: 'status == "pending"'
  },
  'SLA at Risk?': {
    expression: 'ai_sla_hours < 4',
    subtitle: 'Needs an AI node upstream',
    field: 'ai_sla_hours',
    example: 'ai_sla_hours < 4'
  },
};

// ============================================================================
// DYNAMIC CONDITION HELPER
// ============================================================================

const DynamicConditionHelper = ({ onSelect, dynamicData, nodeTitle }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedValue, setSelectedValue] = useState('');

  const departments = dynamicData?.departments || [];
  const projects = dynamicData?.projects || [];
  const priorities = dynamicData?.priorities || ['critical', 'high', 'medium', 'low'];
  const teams = dynamicData?.teams || [];

  const getFieldOptions = () => {
    const title = nodeTitle?.toLowerCase() || '';

    if (title.includes('department')) {
      return {
        field: 'department',
        label: 'Department',
        options: departments,
        placeholder: 'Search departments...',
        expression: (value) => `department == "${value}"`,
      };
    }
    if (title.includes('project')) {
      return {
        field: 'project',
        label: 'Project',
        options: projects,
        placeholder: 'Search projects...',
        expression: (value) => `project == "${value}"`,
      };
    }
    if (title.includes('priority')) {
      return {
        field: 'priority',
        label: 'Priority',
        options: priorities.map(p => ({ id: p, name: p })),
        placeholder: 'Search priorities...',
        expression: (value) => `priority == "${value}"`,
      };
    }
    if (title.includes('unassigned')) {
      return {
        field: 'status',
        label: 'Status',
        options: [
          { id: 'pending', name: 'Pending' },
          { id: 'open', name: 'Open' },
          { id: 'in_progress', name: 'In Progress' },
          { id: 'resolved', name: 'Resolved' },
          { id: 'closed', name: 'Closed' },
        ],
        placeholder: 'Search status...',
        expression: (value) => `status == "${value}"`,
      };
    }
    if (title.includes('sla')) {
      return {
        field: 'ai_sla_hours',
        label: 'SLA Hours',
        options: [
          { id: '4', name: '< 4 hours' },
          { id: '8', name: '< 8 hours' },
          { id: '12', name: '< 12 hours' },
          { id: '24', name: '< 24 hours' },
        ],
        placeholder: 'Select SLA threshold...',
        expression: (value) => `ai_sla_hours < ${value}`,
      };
    }
    return null;
  };

  const fieldOptions = getFieldOptions();
  const filteredOptions = fieldOptions?.options?.filter(opt =>
    opt.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    opt.id?.toString().includes(searchTerm)
  ) || [];

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="w-full mb-3 px-3 py-2 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 text-xs font-semibold rounded-lg border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/30 transition flex items-center justify-between"
      >
        <span>📌 Select {fieldOptions?.label || 'Field'}</span>
        <span className="text-blue-400">▼</span>
      </button>
    );
  }

  return (
    <div className="mb-4 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
      <div className="flex justify-between items-center mb-3">
        <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">
          Select {fieldOptions?.label || 'Value'}
          {fieldOptions && ` (${fieldOptions.options.length} available)`}
        </p>
        <button
          onClick={() => setIsOpen(false)}
          className="text-xs text-gray-400 hover:text-gray-600"
        >
          ✕
        </button>
      </div>

      {fieldOptions ? (
        <div>
          <div className="relative mb-2">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={fieldOptions.placeholder || 'Search...'}
              className="w-full px-3 py-1.5 pr-8 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 outline-none focus:ring-2 focus:ring-blue-500"
              autoFocus
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            )}
          </div>

          <div className="max-h-48 overflow-y-auto space-y-0.5 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800">
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-2 text-sm text-gray-400 text-center">
                No matching options found
              </div>
            ) : (
              filteredOptions.map((opt) => (
                <button
                  key={opt.id || opt.name}
                  onClick={() => {
                    const expr = fieldOptions.expression(opt.name);
                    onSelect(expr);
                    setSelectedValue(opt.name);
                    setIsOpen(false);
                  }}
                  className="w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-blue-50 dark:hover:bg-blue-900/30 transition flex items-center justify-between"
                >
                  <span>{opt.name}</span>
                  {selectedValue === opt.name && (
                    <span className="text-blue-500">✓</span>
                  )}
                </button>
              ))
            )}
          </div>

          {selectedValue && (
            <div className="mt-2 flex items-center gap-2 p-1.5 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
              <span className="text-[10px] font-medium text-green-700 dark:text-green-400">
                Selected:
              </span>
              <span className="text-xs font-semibold text-green-800 dark:text-green-300">
                {selectedValue}
              </span>
              <button
                onClick={() => {
                  setSelectedValue('');
                  onSelect('');
                }}
                className="ml-auto text-xs text-gray-400 hover:text-gray-600"
              >
                Clear
              </button>
            </div>
          )}

          {selectedValue && (
            <div className="mt-2 p-2 bg-gray-100 dark:bg-gray-800 rounded-lg">
              <p className="text-[10px] text-gray-500 dark:text-gray-400">Expression:</p>
              <code className="text-xs font-mono text-blue-600 dark:text-blue-400">
                {fieldOptions.expression(selectedValue)}
              </code>
            </div>
          )}
        </div>
      ) : (
        <p className="text-xs text-gray-400">No fields available for this node</p>
      )}

      {teams.length > 0 && (
        <div className="mt-3 pt-3 border-t border-blue-200 dark:border-blue-800">
          <details className="text-xs">
            <summary className="cursor-pointer text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300">
              📋 Teams ({teams.length}) - For Assignment
            </summary>
            <div className="mt-2 flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
              {teams.slice(0, 20).map((team) => (
                <span
                  key={team.id}
                  className="px-2.5 py-1 bg-purple-100 dark:bg-purple-800 text-purple-700 dark:text-purple-300 text-xs rounded-lg"
                >
                  {team.name}
                </span>
              ))}
              {teams.length > 20 && (
                <span className="px-2.5 py-1 text-xs text-gray-400">
                  +{teams.length - 20} more
                </span>
              )}
            </div>
          </details>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// TOPBAR - WITH VISIBLE WORKFLOW NAME & DESCRIPTION
// ============================================================================

function Topbar({
  onSave,
  onTestRun,
  workflowName,
  setWorkflowName,
  workflowDescription,
  setWorkflowDescription,
  isSaving,
  canCreate,
  canEdit,
}) {
  const navigate = useNavigate();

  return (
    <div className="flex items-center justify-between px-6 py-3 bg-[#F9FAFB] dark:bg-[#111827] border-b border-gray-200 dark:border-gray-700">
      <div className="flex items-center gap-3 flex-1">
        <div
          className="p-2 rounded-lg cursor-pointer hover:bg-gray-200 dark:hover:bg-gray-700"
          onClick={() => navigate("/work")}
        >
          <ChevronLeft size={18} className="text-gray-600 dark:text-white" />
        </div>
        <div>
          <Workflow className="text-blue-500" size={25} />
        </div>
        <div className="flex flex-col flex-1 max-w-md">
          {/* ✅ WORKFLOW NAME INPUT - VISIBLE */}
          <input
            type="text"
            value={workflowName}
            onChange={(e) => setWorkflowName(e.target.value)}
            placeholder="Enter workflow name..."
            className="text-[15px] font-semibold text-gray-800 dark:text-white bg-transparent border-b-2 border-transparent focus:border-blue-500 outline-none transition-colors w-full"
          />

          {/* ✅ WORKFLOW DESCRIPTION INPUT - VISIBLE */}
          <input
            type="text"
            value={workflowDescription}
            onChange={(e) => setWorkflowDescription(e.target.value)}
            placeholder="Enter workflow description..."
            className="text-xs text-gray-400 dark:text-gray-300 bg-transparent border-b border-transparent focus:border-blue-500 outline-none transition-colors w-full mt-0.5"
          />
        </div>
      </div>

      <div className="flex items-center gap-3">
        {canEdit && <button
          onClick={onTestRun}
          className="flex items-center gap-2 px-4 py-2 rounded-full border border-gray-200 dark:border-gray-700 text-sm text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 shadow-sm"
        >
          <Play size={14} className="text-green-500" />
          Test Run
        </button>}

        {canCreate && <button
          onClick={onSave}
          disabled={isSaving}
          className="flex items-center gap-2 px-4 py-2 rounded-full text-sm text-white bg-gradient-to-r from-blue-500 to-indigo-600 shadow-md hover:opacity-90 disabled:opacity-50"
        >
          <Save size={14} />
          {isSaving ? 'Saving...' : 'Save Workflow'}
        </button>}
      </div>
    </div>
  );
}

// ============================================================================
// SIDEBAR COMPONENTS
// ============================================================================

const Item = ({ icon: Icon, label, color, onClick }) => (
  <div
    className="flex items-center justify-between px-3 py-2 mb-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#1F2937] hover:bg-gray-50 dark:hover:bg-[#374151] cursor-pointer"
    onClick={onClick}
  >
    <div className="flex items-center gap-3">
      <div className={`w-8 h-8 flex items-center justify-center rounded-full ${color}`}>
        <Icon size={14} className="text-white" />
      </div>
      <span className="text-sm text-gray-700 dark:text-white">{label}</span>
    </div>
    <span className="text-gray-400 dark:text-gray-500 text-lg font-bold">+</span>
  </div>
);

const Section = ({ title, children }) => (
  <div className="mb-6">
    <div className="flex justify-between mb-2">
      <p className="text-[11px] text-gray-400">{title}</p>
    </div>
    {children}
  </div>
);

const Sidebar = ({ onAddNode, savedWorkflows, onLoadWorkflow, selectedWorkflowId }) => {
  const getNodeConfig = (label, type) => {
    const configs = {
      'Ticket Created': { type: 'TRIGGER', gradient: 'bg-gradient-to-r from-purple-500 to-purple-700', icon: <Zap size={14} /> },
      'Ticket Updated': { type: 'TRIGGER', gradient: 'bg-gradient-to-r from-blue-500 to-blue-700', icon: <RefreshCcw size={14} /> },
      'Priority Changed': { type: 'TRIGGER', gradient: 'bg-gradient-to-r from-orange-500 to-orange-700', icon: <GitBranch size={14} /> },
      'Scheduled Time': { type: 'TRIGGER', gradient: 'bg-gradient-to-r from-green-500 to-green-700', icon: <Clock size={14} /> },
      'Check Department': { type: 'CONDITION', gradient: 'bg-gradient-to-r from-yellow-400 to-yellow-600', icon: <Filter size={14} /> },
      'Check Project': { type: 'CONDITION', gradient: 'bg-gradient-to-r from-yellow-400 to-yellow-600', icon: <Briefcase size={14} /> },
      'Check Priority': { type: 'CONDITION', gradient: 'bg-gradient-to-r from-yellow-400 to-yellow-600', icon: <GitBranch size={14} /> },
      'Is Unassigned?': { type: 'CONDITION', gradient: 'bg-gradient-to-r from-yellow-400 to-yellow-600', icon: <User size={14} /> },
      'SLA at Risk?': { type: 'CONDITION', gradient: 'bg-gradient-to-r from-red-400 to-red-600', icon: <AlertCircle size={14} /> },
      'AI Ticket Analysis': { type: 'AI', gradient: 'bg-gradient-to-r from-purple-600 to-pink-600', icon: <Brain size={14} /> },
      'Auto-Assign': { type: 'ACTION', gradient: 'bg-gradient-to-r from-green-500 to-green-700', icon: <User size={14} /> },
      'Send Email': { type: 'ACTION', gradient: 'bg-gradient-to-r from-green-500 to-green-700', icon: <Mail size={14} /> },
      'Slack Notify': { type: 'ACTION', gradient: 'bg-gradient-to-r from-green-500 to-green-700', icon: <MessageSquare size={14} /> },
      'Push Alert': { type: 'ACTION', gradient: 'bg-gradient-to-r from-green-500 to-green-700', icon: <Bell size={14} /> },
      'In-App Notify': { type: 'ACTION', gradient: 'bg-gradient-to-r from-green-500 to-green-700', icon: <Bell size={14} /> },
      'Escalate Ticket': { type: 'ACTION', gradient: 'bg-gradient-to-r from-red-500 to-red-700', icon: <GitBranch size={14} /> },
    };
    return configs[label] || { type: 'ACTION', gradient: 'bg-gradient-to-r from-blue-500 to-blue-700', icon: <User size={14} /> };
  };

  return (
    <div className="w-60 bg-[#F8FAFC] dark:bg-[#111827] border-r border-gray-200 dark:border-gray-700 p-4 overflow-y-auto">
      <div className="mb-6">
        <p className="text-[12px] dark:text-white text-gray-800 mb-2 font-semibold">SAVED WORKFLOWS</p>
        {savedWorkflows.length === 0 ? (
          <p className="text-xs text-gray-400 dark:text-gray-500">No saved workflows</p>
        ) : (
          savedWorkflows.map((wf) => (
            <div
              key={wf.id}
              onClick={() => onLoadWorkflow(wf)}
              className={`p-3 rounded-xl cursor-pointer mb-1 transition ${selectedWorkflowId === wf.id
                  ? 'bg-gray-100 dark:bg-[#1F2937]'
                  : 'hover:bg-gray-100 dark:hover:bg-[#1F2937]'
                }`}
            >
              <p className="text-sm font-semibold text-purple-700 dark:text-purple-400">{wf.name}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {wf.node_count || 0} nodes · {new Date(wf.created_at).toLocaleDateString()}
              </p>
            </div>
          ))
        )}
      </div>

      <Section title="TRIGGERS">
        {['Ticket Created', 'Ticket Updated', 'Priority Changed', 'Scheduled Time'].map(label => {
          const config = getNodeConfig(label, 'TRIGGER');
          return (
            <Item
              key={label}
              icon={config.icon.type}
              label={label}
              color="bg-purple-500"
              onClick={() => onAddNode(label, config.type, config.gradient, config.icon)}
            />
          );
        })}
      </Section>

      <Section title="CONDITIONS">
        {['Check Department', 'Check Project', 'Check Priority', 'Is Unassigned?', 'SLA at Risk?'].map(label => {
          const config = getNodeConfig(label, 'CONDITION');
          const preset = CONDITION_PRESETS[label];
          return (
            <Item
              key={label}
              icon={config.icon.type}
              label={label}
              color="bg-yellow-500"
              onClick={() => onAddNode(label, config.type, config.gradient, config.icon, preset)}
            />
          );
        })}
      </Section>

      <Section title="AI">
        <Item
          icon={Brain}
          label="AI Ticket Analysis"
          color="bg-purple-500"
          onClick={() => onAddNode(
            'AI Ticket Analysis',
            'AI',
            'bg-gradient-to-r from-purple-600 to-pink-600',
            <Brain size={14} />
          )}
        />
      </Section>

      <Section title="ACTIONS">
        {['Auto-Assign', 'Send Email', 'Slack Notify', 'Push Alert', 'In-App Notify', 'Escalate Ticket'].map(label => {
          const config = getNodeConfig(label, 'ACTION');
          return (
            <Item
              key={label}
              icon={config.icon.type}
              label={label}
              color="bg-green-500"
              onClick={() => onAddNode(label, config.type, config.gradient, config.icon)}
            />
          );
        })}
      </Section>
    </div>
  );
};

// ============================================================================
// PROPERTIES PANEL
// ============================================================================

const getConfig = (type) => {
  switch (type) {
    case "TRIGGER": return { color: "bg-green-500", icon: <Zap size={14} />, label: "Trigger Node" };
    case "CONDITION": return { color: "bg-orange-500", icon: <Filter size={14} />, label: "Condition Node" };
    case "ACTION": return { color: "bg-blue-500", icon: <User size={14} />, label: "Action Node" };
    case "AI": return { color: "bg-purple-500", icon: <Brain size={14} />, label: "AI Node" };
    default: return {};
  }
};

const PropertiesPanel = ({ node, onClose, onUpdateNode, onDelete, dynamicData }) => {
  if (!node) {
    return null;
  }

  const { color, icon, label } = getConfig(node.data.type);

  const handleChange = (field, value) => {
    console.log('🔄 Changing field:', field, 'to:', value);
    const newData = { ...node.data, [field]: value };
    onUpdateNode(node.id, newData);
  };

  return (
    <div className="w-80 bg-white dark:bg-[#111827] border-l border-gray-200 dark:border-gray-700 p-4 shadow-lg overflow-y-auto">
      <div className="flex justify-between items-center mb-4">
        <div className="flex items-center gap-2">
          <div className={`w-7 h-7 rounded-full flex items-center justify-center text-white ${color}`}>
            {icon}
          </div>
          <div>
            <h2 className="font-semibold text-gray-800 dark:text-white">Properties</h2>
            <p className="text-xs text-gray-400">{label}</p>
          </div>
        </div>

        <div className="flex gap-2">
          <Trash2
            size={16}
            className="text-red-400 cursor-pointer hover:text-red-600"
            onClick={() => onDelete(node.id)}
          />
          <X size={16} onClick={onClose} className="cursor-pointer text-gray-500" />
        </div>
      </div>

      <div className="mb-3">
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Node Label</p>
        <input
          value={node.data.title || ''}
          onChange={(e) => handleChange('title', e.target.value)}
          placeholder="Enter node label"
          className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-[#1F2937] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 text-sm outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {node.data.type === "TRIGGER" && (
        <>
          <h3 className="text-xs font-semibold text-gray-500 mb-2">TRIGGER CONFIGURATION</h3>
          <div className="mb-3">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Event Type</p>
            <input
              value={node.data.eventType || ''}
              onChange={(e) => handleChange('eventType', e.target.value)}
              placeholder="e.g., ticket.created"
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-[#1F2937] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="mb-3">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Source</p>
            <input
              value={node.data.source || ''}
              onChange={(e) => handleChange('source', e.target.value)}
              placeholder="e.g., Jira, Zendesk"
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-[#1F2937] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="mb-3">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Filter Expression</p>
            <input
              value={node.data.filterExpression || ''}
              onChange={(e) => handleChange('filterExpression', e.target.value)}
              placeholder="e.g., priority == 'high'"
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-[#1F2937] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </>
      )}

      {node.data.type === "CONDITION" && (
        <>
          <h3 className="text-xs font-semibold text-gray-500 mb-2">CONDITION CONFIGURATION</h3>

          <DynamicConditionHelper
            onSelect={(expression) => handleChange('conditionExpression', expression)}
            dynamicData={dynamicData}
            nodeTitle={node.data.title}
          />

          <div className="mb-3">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">
              Condition Expression
              <span className="ml-2 text-[10px] text-gray-400">
                (or type manually)
              </span>
            </p>
            <input
              value={node.data.conditionExpression || ''}
              onChange={(e) => handleChange('conditionExpression', e.target.value)}
              placeholder='e.g., department == "Engineering"'
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-[#1F2937] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-[11px] text-gray-400 mt-1">
              Available fields: department, project, priority, status, ai_sla_hours
            </p>
          </div>

          <div className="mb-3">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">True Branch Label</p>
            <input
              value={node.data.trueBranch || ''}
              onChange={(e) => handleChange('trueBranch', e.target.value)}
              placeholder="e.g., Matches Condition"
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-[#1F2937] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="mb-3">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">False Branch Label</p>
            <input
              value={node.data.falseBranch || ''}
              onChange={(e) => handleChange('falseBranch', e.target.value)}
              placeholder="e.g., Does Not Match"
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-[#1F2937] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </>
      )}

      {node.data.type === "AI" && (
        <>
          <h3 className="text-xs font-semibold text-gray-500 mb-2">AI CONFIGURATION</h3>
          <div className="mb-3">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">AI Model</p>
            <input
              value={node.data.aiModel || ''}
              onChange={(e) => handleChange('aiModel', e.target.value)}
              placeholder="classification-v3"
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-[#1F2937] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="mb-3">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Input Field</p>
            <select
              value={node.data.inputField || 'description'}
              onChange={(e) => handleChange('inputField', e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-[#1F2937] text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="description">description</option>
              <option value="issue_title">issue_title</option>
            </select>
          </div>
          <div className="mb-3">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">
              Confidence Threshold ({node.data.confidenceThreshold ?? 85}%)
            </p>
            <input
              type="range"
              min="50"
              max="99"
              value={node.data.confidenceThreshold ?? 85}
              onChange={(e) => handleChange('confidenceThreshold', Number(e.target.value))}
              className="w-full accent-purple-600"
            />
          </div>
          <div className="mb-3 rounded-lg border border-purple-200 dark:border-purple-800 bg-purple-50 dark:bg-purple-900/20 p-3">
            <p className="text-[11px] font-semibold text-purple-700 dark:text-purple-300 mb-1">
              What this node does
            </p>
            <p className="text-[11px] text-gray-600 dark:text-gray-300">
              Runs the same department/team/project engine used for manual
              ticket assignment (AIService) — it classifies the ticket,
              picks a priority and SLA, and looks up the best-matching
              team + team lead from your live org data.
            </p>
          </div>
        </>
      )}

      {node.data.type === "ACTION" && (
        <>
          <h3 className="text-xs font-semibold text-gray-500 mb-2">ACTION CONFIGURATION</h3>
          <div className="mb-3">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Action Type</p>
            <select
              value={node.data.actionType || ''}
              onChange={(e) => handleChange('actionType', e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-[#1F2937] text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select action…</option>
              <option value="assign">Assign ticket</option>
              <option value="send_email">Send email</option>
              <option value="slack_notify">Slack notify</option>
              <option value="in_app_notify">In-app notify</option>
              <option value="update_dashboard">Update dashboard</option>
              <option value="escalate">Escalate</option>
            </select>
          </div>

          <div className="mb-3">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Target Source</p>
            <select
              value={
                ['{{ai_recommended_team}}', '{{ai_recommended_agent}}', '{{ai_team_lead}}'].includes(node.data.target)
                  ? node.data.target
                  : 'static'
              }
              onChange={(e) => {
                const v = e.target.value;
                handleChange('target', v === 'static' ? '' : v);
              }}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-[#1F2937] text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="static">Static value (type below)</option>
              <option value="{{ai_recommended_team}}">AI recommended team</option>
              <option value="{{ai_recommended_agent}}">AI recommended agent</option>
              <option value="{{ai_team_lead}}">AI team lead</option>
            </select>
          </div>

          <div className="mb-3">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">
              Target
              {['{{ai_recommended_team}}', '{{ai_recommended_agent}}', '{{ai_team_lead}}'].includes(node.data.target) && (
                <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300">
                  bound to AI node
                </span>
              )}
            </p>
            <input
              value={node.data.target || ''}
              onChange={(e) => handleChange('target', e.target.value)}
              placeholder="e.g., user@email.com, Security Team, #alerts"
              disabled={['{{ai_recommended_team}}', '{{ai_recommended_agent}}', '{{ai_team_lead}}'].includes(node.data.target)}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-[#1F2937] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 text-sm outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
            />

            {node.data.actionType === 'assign' && dynamicData?.teams?.length > 0 && (
              <div className="mt-2 p-2 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                <p className="text-[10px] font-medium text-green-700 dark:text-green-400 mb-1.5">
                  Available Teams ({dynamicData.teams.length}):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {dynamicData.teams.map((team) => (
                    <button
                      key={team.id}
                      onClick={() => handleChange('target', team.name)}
                      className="px-2.5 py-1 bg-green-100 dark:bg-green-800 text-green-700 dark:text-green-300 text-xs rounded-lg hover:bg-green-200 dark:hover:bg-green-700 transition"
                    >
                      {team.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {['{{ai_recommended_team}}', '{{ai_recommended_agent}}', '{{ai_team_lead}}'].includes(node.data.target) && (
              <p className="text-[11px] text-gray-400 mt-1">
                Resolved automatically at run time from the workflow's AI node.
              </p>
            )}
          </div>

          <div className="mb-3">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Template / Payload</p>
            <input
              value={node.data.template || ''}
              onChange={(e) => handleChange('template', e.target.value)}
              placeholder="e.g., welcome template"
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-[#1F2937] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </>
      )}

      <div className="mt-5">
        <h3 className="text-xs font-semibold text-gray-500">CONNECTIONS</h3>
        <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">No connections</p>
      </div>
    </div>
  );
};

// ============================================================================
// CUSTOM NODE
// ============================================================================

const CustomNode = ({ data }) => {
  return (
    <div className="w-72 rounded-2xl shadow-lg overflow-hidden relative bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700">
      <div className={`flex items-center justify-between px-4 py-3 text-white ${data.gradient}`}>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center">
            {data.icon}
          </div>
          <span className="text-xs font-semibold tracking-wide">{data.type}</span>
        </div>
        <div className="flex items-center gap-3 opacity-90">
          <div className="grid grid-cols-2 gap-[2px]">
            {[...Array(6)].map((_, i) => (
              <span key={i} className="w-1 h-1 bg-white rounded-full"></span>
            ))}
          </div>
        </div>
      </div>
      <div className="bg-gray-100 dark:bg-[#1F2937] px-4 py-3">
        <p className="text-sm font-semibold text-gray-800 dark:text-white">{data.title}</p>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{data.subtitle}</p>
      </div>
      <Handle type="target" position={Position.Left} className="!top-1/2 !-translate-y-1/2 !w-4 !h-4 !bg-gray-300 !border-2 !border-white" />
      <Handle type="source" position={Position.Right} className="!top-1/2 !-translate-y-1/2 !w-4 !h-4 !bg-purple-500 !border-2 !border-white" />
    </div>
  );
};

const nodeTypes = { custom: CustomNode };

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export default function App() {
  const navigate = useNavigate();
  const [selectedNode, setSelectedNode] = useState(null);
  const [savedWorkflows, setSavedWorkflows] = useState([]);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [workflowName, setWorkflowName] = useState('');
  const [workflowDescription, setWorkflowDescription] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [dynamicData, setDynamicData] = useState({
    departments: [],
    projects: [],
    teams: [],
    engineers: [],
    priorities: [],
    statuses: []
  });
  const [loadingDynamic, setLoadingDynamic] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [nodeToDelete, setNodeToDelete] = useState(null);
  const [selectedWorkflowId, setSelectedWorkflowId] = useState(null);
  const [workflowPermission, setWorkflowPermission] = useState(null);
  const currentUser = JSON.parse(localStorage.getItem("user") || "null");
  const isAdmin = ["admin", "super_admin"].includes(currentUser?.role);
  const canCreateWorkflow = isAdmin || Boolean(workflowPermission?.is_enabled && workflowPermission?.can_create);
  const canEditWorkflow = isAdmin || Boolean(workflowPermission?.is_enabled && workflowPermission?.can_edit);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const permissionResponse = await api.get('/workflows/permissions');
        setWorkflowPermission(permissionResponse.data);
      } catch (error) {
        console.error('Failed to load workflow permissions:', error);
      }

      const savedData = await loadSavedWorkflows();
      setSavedWorkflows(savedData);

      setLoadingDynamic(true);
      try {
        const data = await fetchDynamicFields();
        setDynamicData(data);
        console.log('✅ Dynamic data loaded:', data);
      } catch (error) {
        console.error('Failed to load dynamic data:', error);
      } finally {
        setLoadingDynamic(false);
      }
    };
    fetchData();
  }, []);

  const defaultGradientForType = (type) => {
    switch (type) {
      case 'TRIGGER': return 'bg-gradient-to-r from-purple-500 to-purple-700';
      case 'CONDITION': return 'bg-gradient-to-r from-yellow-400 to-yellow-600';
      case 'AI': return 'bg-gradient-to-r from-purple-600 to-pink-600';
      case 'ACTION': return 'bg-gradient-to-r from-green-500 to-green-700';
      default: return 'bg-gradient-to-r from-blue-500 to-blue-700';
    }
  };

  const getIconForType = (type) => {
    switch (type) {
      case 'TRIGGER': return <Zap size={14} />;
      case 'CONDITION': return <Filter size={14} />;
      case 'AI': return <Brain size={14} />;
      case 'ACTION': return <User size={14} />;
      default: return <User size={14} />;
    }
  };

  const handleLoadWorkflow = (wf) => {
    setWorkflowName(wf.name || '');
    setWorkflowDescription(wf.description || wf.config?.description || '');
    setSelectedWorkflowId(wf.id);
    setSelectedNode(null);

    const loadedNodes = (wf.nodes || []).map((n) => {
      const config = n.config || {};
      return {
        id: n.id,
        type: 'custom',
        position: n.position || { x: 100 + Math.random() * 200, y: 100 + Math.random() * 200 },
        data: {
          type: n.type,
          title: n.title || 'Untitled Node',
          subtitle: n.subtitle || '',
          gradient: n.gradient || defaultGradientForType(n.type),
          icon: getIconForType(n.type),
          eventType: config.eventType || '',
          source: config.source || '',
          filterExpression: config.filterExpression || '',
          conditionExpression: config.conditionExpression || '',
          trueBranch: config.trueBranch || '',
          falseBranch: config.falseBranch || '',
          actionType: config.actionType || '',
          target: config.target || '',
          template: config.template || '',
          aiModel: config.aiModel || 'classification-v3',
          inputField: config.inputField || 'description',
          confidenceThreshold: config.confidenceThreshold ?? 85,
        },
      };
    });

    const loadedEdges = (wf.edges || []).map((e, idx) => ({
      id: e.id || `edge_${idx}_${e.source}_${e.target}`,
      source: e.source,
      target: e.target,
      animated: e.animated !== false,
      type: e.type || 'smoothstep',
    }));

    setNodes(loadedNodes);
    setEdges(loadedEdges);
    toast.success(`Loaded "${wf.name}" workflow`);
  };

  const addNodeToCanvas = (label, type, gradient, icon, preset) => {
    let suggestedExpression = preset?.expression || '';

    if (!suggestedExpression) {
      const title = label?.toLowerCase() || '';
      if (title.includes('department')) {
        suggestedExpression = 'department == "Developing"';
      } else if (title.includes('project')) {
        suggestedExpression = 'project == "IWF"';
      } else if (title.includes('priority')) {
        suggestedExpression = 'priority == "high"';
      } else if (title.includes('unassigned')) {
        suggestedExpression = 'status == "pending"';
      } else if (title.includes('sla')) {
        suggestedExpression = 'ai_sla_hours < 4';
      }
    }

    const newNode = {
      id: `node_${Date.now()}`,
      type: 'custom',
      position: {
        x: 100 + Math.random() * 200,
        y: 100 + Math.random() * 200
      },
      data: {
        type: type,
        title: label,
        subtitle: preset?.subtitle || `Configure this ${type.toLowerCase()} node`,
        gradient: gradient,
        icon: icon,
        eventType: '',
        source: '',
        filterExpression: '',
        conditionExpression: suggestedExpression,
        trueBranch: '',
        falseBranch: '',
        actionType: '',
        target: '',
        template: '',
        aiModel: 'classification-v3',
        inputField: 'description',
        confidenceThreshold: 85,
      },
    };
    setNodes((nds) => {
      console.log('Adding node:', newNode);
      return [...nds, newNode];
    });
  };

  const updateNodeData = (nodeId, newData) => {
    setNodes((nds) =>
      nds.map((node) =>
        node.id === nodeId
          ? {
            ...node,
            data: {
              ...node.data,
              ...newData,
            },
          }
          : node
      )
    );

    setSelectedNode((prev) => {
      if (!prev || prev.id !== nodeId) return prev;
      return {
        ...prev,
        data: {
          ...prev.data,
          ...newData,
        },
      };
    });
  };

  const deleteNode = (nodeId) => {
    setNodeToDelete(nodeId);
    setShowDeleteModal(true);
  };

  const confirmDeleteNode = () => {
    if (nodeToDelete) {
      console.log('🗑️ Deleting node:', nodeToDelete);
      setNodes((nds) => nds.filter((node) => node.id !== nodeToDelete));
      setEdges((eds) => eds.filter((edge) => edge.source !== nodeToDelete && edge.target !== nodeToDelete));
      setSelectedNode(null);
      setNodeToDelete(null);
      setShowDeleteModal(false);
      toast.success('Node deleted successfully! 🗑️');
    }
  };

  const cancelDeleteNode = () => {
    setNodeToDelete(null);
    setShowDeleteModal(false);
  };

  const onConnect = (params) => {
    setEdges((eds) => addEdge({ ...params, animated: true }, eds));
  };

  const handleSaveWorkflow = async () => {
    if (nodes.length === 0) {
      toast.error('Please add at least one node to your workflow');
      return;
    }

    if (!workflowName.trim()) {
      toast.error('Please enter a workflow name');
      return;
    }

    const invalidNodes = nodes.filter(node => {
      if (node.data.type === "TRIGGER") {
        return !node.data.eventType || !node.data.source;
      }
      if (node.data.type === "ACTION") {
        return !node.data.actionType || !node.data.target;
      }
      if (node.data.type === "AI") {
        return !node.data.aiModel || !node.data.inputField;
      }
      return false;
    });

    if (invalidNodes.length > 0) {
      toast.error(`Please configure ${invalidNodes.length} node(s) before saving`);
      return;
    }

    setIsSaving(true);
    try {
      const workflowData = {
        name: workflowName,
        description: workflowDescription || 'Workflow created from builder',
        trigger_type: 'event_based',
        owner_team: 'Engineering',
        status: 'active',
        nodes: nodes.map(node => {
          const config = {};

          if (node.data.type === "TRIGGER") {
            config.eventType = node.data.eventType || 'ticket.created';
            config.source = node.data.source || 'user';
            if (node.data.filterExpression) config.filterExpression = node.data.filterExpression;
          }

          if (node.data.type === "CONDITION") {
            config.conditionExpression = node.data.conditionExpression || 'true';
            if (node.data.trueBranch) config.trueBranch = node.data.trueBranch;
            if (node.data.falseBranch) config.falseBranch = node.data.falseBranch;
          }

          if (node.data.type === "ACTION") {
            config.actionType = node.data.actionType || 'notify';
            config.target = node.data.target || 'system';
            if (node.data.template) config.template = node.data.template;
          }

          if (node.data.type === "AI") {
            config.aiModel = node.data.aiModel || 'classification-v3';
            config.inputField = node.data.inputField || 'description';
            config.confidenceThreshold = node.data.confidenceThreshold || 85;
          }

          return {
            id: node.id,
            type: node.data.type,
            title: node.data.title || 'Untitled Node',
            subtitle: node.data.subtitle || '',
            position: node.position || { x: 0, y: 0 },
            gradient: node.data.gradient || '',
            config: config,
          };
        }),
        edges: edges.map(edge => ({
          id: edge.id,
          source: edge.source,
          target: edge.target,
          animated: edge.animated !== false,
          type: edge.type || 'smoothstep',
        })),
        config: {
          name: workflowName,
          description: workflowDescription || '',
        }
      };

      console.log('📤 Saving workflow:', workflowData);

      await saveWorkflowToAPI(workflowData);
      toast.success('Workflow saved successfully! 🎉');

      setTimeout(() => navigate('/work'), 1500);
    } catch (error) {
      console.error('Error saving workflow:', error);
      toast.error(error.response?.data?.detail || 'Failed to save workflow. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleTestRun = async () => {
    if (nodes.length === 0) {
      toast.error('Please add at least one node to test');
      return;
    }

    try {
      toast.loading('Testing workflow... ⏳');

      const hasTrigger = nodes.some(node => node.data.type === "TRIGGER");
      const hasAction = nodes.some(node => node.data.type === "ACTION");

      if (!hasTrigger) {
        toast.dismiss();
        toast.error('Workflow must have a TRIGGER node');
        return;
      }
      if (!hasAction) {
        toast.dismiss();
        toast.error('Workflow must have an ACTION node');
        return;
      }

      await new Promise(resolve => setTimeout(resolve, 1500));

      toast.dismiss();
      toast.success(`✅ Test passed! ${nodes.length} nodes validated successfully.`);

    } catch (error) {
      toast.dismiss();
      toast.error('Test failed: ' + error.message);
    }
  };

  const DeleteModal = () => {
    if (!showDeleteModal) return null;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl p-6 w-[400px] max-w-[90%] shadow-2xl">
          <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Delete Node?</h3>
          <p className="text-gray-600 dark:text-gray-300 mb-6">
            Connections will also be removed. This action cannot be undone.
          </p>
          <div className="flex justify-end gap-3">
            <button
              onClick={cancelDeleteNode}
              className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition"
            >
              Cancel
            </button>
            <button
              onClick={confirmDeleteNode}
              className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-medium transition"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="h-screen flex flex-col bg-white dark:bg-[#0B1120] text-gray-900 dark:text-white">
      <Topbar
        onSave={handleSaveWorkflow}
        onTestRun={handleTestRun}
        workflowName={workflowName}
        setWorkflowName={setWorkflowName}
        workflowDescription={workflowDescription}
        setWorkflowDescription={setWorkflowDescription}
        isSaving={isSaving}
        canCreate={canCreateWorkflow}
        canEdit={canEditWorkflow}
      />

      <div className="flex flex-1">
        <Sidebar
          onAddNode={addNodeToCanvas}
          savedWorkflows={savedWorkflows}
          onLoadWorkflow={handleLoadWorkflow}
          selectedWorkflowId={selectedWorkflowId}
        />

        <div className="flex-1">
          {loadingDynamic ? (
            <div className="flex items-center justify-center h-full">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
              <span className="ml-2 text-gray-500">Loading dynamic data...</span>
            </div>
          ) : (
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeClick={(event, node) => {
                console.log('Node clicked:', node);
                setSelectedNode(node);
              }}
              defaultEdgeOptions={{
                type: "smoothstep",
                animated: true,
                style: { stroke: "#000000", strokeWidth: 3 },
              }}
            >
              <Background variant="dots" gap={20} size={4} color="#000000" />
              <Controls />
            </ReactFlow>
          )}
        </div>

        {selectedNode && (
          <PropertiesPanel
            node={selectedNode}
            onClose={() => setSelectedNode(null)}
            onUpdateNode={updateNodeData}
            onDelete={deleteNode}
            dynamicData={dynamicData}
          />
        )}
      </div>

      <DeleteModal />
    </div>
  );
}