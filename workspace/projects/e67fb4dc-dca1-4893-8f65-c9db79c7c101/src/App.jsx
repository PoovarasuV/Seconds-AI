import React, { useState, useEffect } from 'react';
import {
  CheckCircle2, Circle, Clock, AlertCircle, Plus, FolderKanban,
  LayoutDashboard, Calendar, Search, Filter, MoreVertical, Trash2,
  Edit3, CheckSquare, Tag, ArrowUpRight, ChevronRight, X, Sparkles,
  BarChart3, ListTodo, Sun, Moon, Check, AlertTriangle, Layers, Play
} from 'lucide-react';

const INITIAL_PROJECTS = [
  { id: 'proj-1', name: '🚀 Product Launch', color: 'indigo', description: 'Q1 flagship product release and marketing' },
  { id: 'proj-2', name: '💻 Website Redesign', color: 'emerald', description: 'Next-gen UI/UX overhaul and performance' },
  { id: 'proj-3', name: '📚 Personal Growth', color: 'amber', description: 'Learning, fitness, and wellness goals' }
];

const INITIAL_TASKS = [
  {
    id: 'task-1',
    title: 'Finalize user authentication flow',
    description: 'Implement OAuth2 login with Google and GitHub, plus password reset emails.',
    projectId: 'proj-1',
    priority: 'urgent',
    status: 'in-progress',
    dueDate: new Date(Date.now() + 86400000 * 1).toISOString().split('T')[0],
    tags: ['Backend', 'Security'],
    subtasks: [
      { id: 'sub-1', title: 'Setup Google console credentials', completed: true },
      { id: 'sub-2', title: 'Implement JWT token verification', completed: false },
      { id: 'sub-3', title: 'Write integration tests', completed: false }
    ]
  },
  {
    id: 'task-2',
    title: 'Design new landing page wireframes',
    description: 'Create high-fidelity Figma mockups for hero section, features grid, and pricing.',
    projectId: 'proj-2',
    priority: 'high',
    status: 'todo',
    dueDate: new Date(Date.now() + 86400000 * 3).toISOString().split('T')[0],
    tags: ['Design', 'Figma'],
    subtasks: [
      { id: 'sub-4', title: 'Competitor analysis', completed: true },
      { id: 'sub-5', title: 'Draft mobile layout', completed: false }
    ]
  },
  {
    id: 'task-3',
    title: 'Read 2 chapters of "Designing Data-Intensive Applications"',
    description: 'Focus on database indexing and B-Trees.',
    projectId: 'proj-3',
    priority: 'medium',
    status: 'completed',
    dueDate: new Date(Date.now() - 86400000 * 1).toISOString().split('T')[0],
    tags: ['Reading', 'Architecture'],
    subtasks: [
      { id: 'sub-6', title: 'Read Chapter 3', completed: true },
      { id: 'sub-7', title: 'Take notes on B-Trees', completed: true }
    ]
  },
  {
    id: 'task-4',
    title: 'Optimize API response latency',
    description: 'Profile slow SQL queries and add Redis caching layer for dashboard stats.',
    projectId: 'proj-1',
    priority: 'urgent',
    status: 'todo',
    dueDate: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
    tags: ['Performance', 'Backend'],
    subtasks: []
  },
  {
    id: 'task-5',
    title: 'Weekly team sprint retrospective',
    description: 'Review velocity, blockers, and action items for next sprint.',
    projectId: 'proj-2',
    priority: 'low',
    status: 'todo',
    dueDate: new Date(Date.now() + 86400000 * 5).toISOString().split('T')[0],
    tags: ['Meeting', 'Agile'],
    subtasks: []
  }
];

const PRIORITIES = {
  urgent: { label: 'Urgent', bg: 'bg-rose-50 text-rose-700 border-rose-200', badge: 'bg-rose-500', icon: AlertTriangle, val: 4 },
  high: { label: 'High', bg: 'bg-amber-50 text-amber-700 border-amber-200', badge: 'bg-amber-500', icon: AlertCircle, val: 3 },
  medium: { label: 'Medium', bg: 'bg-sky-50 text-sky-700 border-sky-200', badge: 'bg-sky-500', icon: Clock, val: 2 },
  low: { label: 'Low', bg: 'bg-slate-50 text-slate-600 border-slate-200', badge: 'bg-slate-400', icon: Circle, val: 1 }
};

const PROJECT_COLORS = {
  indigo: { bg: 'bg-indigo-50 text-indigo-700 border-indigo-200', dot: 'bg-indigo-600', ring: 'focus:ring-indigo-500' },
  emerald: { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-600', ring: 'focus:ring-emerald-500' },
  amber: { bg: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-600', ring: 'focus:ring-amber-500' },
  purple: { bg: 'bg-purple-50 text-purple-700 border-purple-200', dot: 'bg-purple-600', ring: 'focus:ring-purple-500' },
  rose: { bg: 'bg-rose-50 text-rose-700 border-rose-200', dot: 'bg-rose-600', ring: 'focus:ring-rose-500' }
};

export default function App() {
  const [tasks, setTasks] = useState(() => {
    const saved = localStorage.getItem('taskflow_tasks');
    return saved ? JSON.parse(saved) : INITIAL_TASKS;
  });

  const [projects, setProjects] = useState(() => {
    const saved = localStorage.getItem('taskflow_projects');
    return saved ? JSON.parse(saved) : INITIAL_PROJECTS;
  });

  const [activeTab, setActiveTab] = useState('inbox'); // inbox, today, upcoming, proj-{id}, analytics
  const [viewMode, setViewMode] = useState('list'); // list, kanban
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modals
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);

  // New Task Form State
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    projectId: 'proj-1',
    priority: 'medium',
    dueDate: new Date().toISOString().split('T')[0],
    tagsStr: '',
    subtasks: []
  });

  // New Project Form State
  const [projectForm, setProjectForm] = useState({
    name: '',
    description: '',
    color: 'indigo'
  });

  useEffect(() => {
    localStorage.setItem('taskflow_tasks', JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    localStorage.setItem('taskflow_projects', JSON.stringify(projects));
  }, [projects]);

  // Task Actions
  const handleSaveTask = (e) => {
    e.preventDefault();
    if (!taskForm.title.trim()) return;

    const tags = taskForm.tagsStr
      ? taskForm.tagsStr.split(',').map(t => t.trim()).filter(Boolean)
      : [];

    if (editingTask) {
      setTasks(tasks.map(t => t.id === editingTask.id ? {
        ...t,
        title: taskForm.title,
        description: taskForm.description,
        projectId: taskForm.projectId,
        priority: taskForm.priority,
        dueDate: taskForm.dueDate,
        tags,
        subtasks: taskForm.subtasks
      } : t));
    } else {
      const newTask = {
        id: 'task-' + Date.now(),
        title: taskForm.title,
        description: taskForm.description,
        projectId: taskForm.projectId,
        priority: taskForm.priority,
        status: 'todo',
        dueDate: taskForm.dueDate,
        tags,
        subtasks: taskForm.subtasks
      };
      setTasks([newTask, ...tasks]);
    }

    closeTaskModal();
  };

  const openNewTaskModal = () => {
    setEditingTask(null);
    setTaskForm({
      title: '',
      description: '',
      projectId: activeTab.startsWith('proj-') ? activeTab : (projects[0]?.id || 'proj-1'),
      priority: 'medium',
      dueDate: new Date().toISOString().split('T')[0],
      tagsStr: '',
      subtasks: []
    });
    setIsTaskModalOpen(true);
  };

  const openEditTaskModal = (task) => {
    setEditingTask(task);
    setTaskForm({
      title: task.title,
      description: task.description || '',
      projectId: task.projectId,
      priority: task.priority,
      dueDate: task.dueDate || new Date().toISOString().split('T')[0],
      tagsStr: task.tags ? task.tags.join(', ') : '',
      subtasks: task.subtasks ? [...task.subtasks] : []
    });
    setIsTaskModalOpen(true);
  };

  const closeTaskModal = () => {
    setIsTaskModalOpen(false);
    setEditingTask(null);
  };

  const handleDeleteTask = (id) => {
    setTasks(tasks.filter(t => t.id !== id));
  };

  const handleToggleStatus = (id) => {
    setTasks(tasks.map(t => {
      if (t.id === id) {
        const nextStatus = t.status === 'completed' ? 'todo' : 'completed';
        return { ...t, status: nextStatus };
      }
      return t;
    }));
  };

  // Project Actions
  const handleSaveProject = (e) => {
    e.preventDefault();
    if (!projectForm.name.trim()) return;

    const newProj = {
      id: 'proj-' + Date.now(),
      name: projectForm.name,
      description: projectForm.description,
      color: projectForm.color
    };

    setProjects([...projects, newProj]);
    setActiveTab(newProj.id);
    setIsProjectModalOpen(false);
    setProjectForm({ name: '', description: '', color: 'indigo' });
  };

  const handleDeleteProject = (projId, e) => {
    e.stopPropagation();
    if (confirm('Are you sure you want to delete this project? Associated tasks will remain in inbox.')) {
      setProjects(projects.filter(p => p.id !== projId));
      setTasks(tasks.map(t => t.projectId === projId ? { ...t, projectId: 'proj-1' } : t));
      if (activeTab === projId) setActiveTab('inbox');
    }
  };

  // Filter tasks based on activeTab, search, and filters
  const filteredTasks = tasks.filter(task => {
    // Tab filter
    if (activeTab === 'inbox') {
      // show all
    } else if (activeTab === 'today') {
      const todayStr = new Date().toISOString().split('T')[0];
      if (task.dueDate !== todayStr) return false;
    } else if (activeTab === 'upcoming') {
      const todayStr = new Date().toISOString().split('T')[0];
      if (task.dueDate <= todayStr) return false;
    } else if (activeTab.startsWith('proj-')) {
      if (task.projectId !== activeTab) return false;
    }

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = task.title.toLowerCase().includes(q);
      const matchDesc = task.description && task.description.toLowerCase().includes(q);
      const matchTag = task.tags && task.tags.some(t => t.toLowerCase().includes(q));
      if (!matchTitle && !matchDesc && !matchTag) return false;
    }

    // Priority filter
    if (priorityFilter !== 'all' && task.priority !== priorityFilter) {
      return false;
    }

    // Status filter
    if (statusFilter !== 'all' && task.status !== statusFilter) {
      return false;
    }

    return true;
  });

  // Stats
  const totalTasksCount = tasks.length;
  const completedTasksCount = tasks.filter(t => t.status === 'completed').length;
  const urgentTasksCount = tasks.filter(t => t.priority === 'urgent' && t.status !== 'completed').length;
  const todayStr = new Date().toISOString().split('T')[0];
  const todayTasksCount = tasks.filter(t => t.dueDate === todayStr).length;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row text-slate-800 font-sans">
      
      {/* SIDEBAR */}
      <aside className="w-full md:w-72 bg-white border-r border-slate-200 flex flex-col justify-between shrink-0">
        <div>
          {/* Logo & App title */}
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-md shadow-indigo-200">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-bold text-lg text-slate-900 leading-tight">TaskFlow PRO</h1>
                <p className="text-xs text-slate-500 font-medium">Modern Workspace</p>
              </div>
            </div>
          </div>

          {/* Navigation Links */}
          <div className="px-4 py-6 space-y-1">
            <p className="px-3 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Overview</p>
            
            <button
              onClick={() => setActiveTab('inbox')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === 'inbox' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center space-x-3">
                <ListTodo className={`w-4 h-4 ${activeTab === 'inbox' ? 'text-indigo-600' : 'text-slate-500'}`} />
                <span>All Tasks</span>
              </div>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                {tasks.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('today')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === 'today' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center space-x-3">
                <Calendar className={`w-4 h-4 ${activeTab === 'today' ? 'text-indigo-600' : 'text-slate-500'}`} />
                <span>Due Today</span>
              </div>
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${todayTasksCount > 0 ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-200 text-slate-700'}`}>
                {todayTasksCount}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('upcoming')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === 'upcoming' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center space-x-3">
                <Clock className={`w-4 h-4 ${activeTab === 'upcoming' ? 'text-indigo-600' : 'text-slate-500'}`} />
                <span>Upcoming</span>
              </div>
            </button>

            <button
              onClick={() => setActiveTab('analytics')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === 'analytics' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center space-x-3">
                <BarChart3 className={`w-4 h-4 ${activeTab === 'analytics' ? 'text-indigo-600' : 'text-slate-500'}`} />
                <span>Analytics & Dashboard</span>
              </div>
            </button>
          </div>

          {/* Projects Section */}
          <div className="px-4 py-2">
            <div className="flex items-center justify-between px-3 mb-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Projects</p>
              <button
                onClick={() => setIsProjectModalOpen(true)}
                className="text-slate-400 hover:text-indigo-600 transition-colors p-1 rounded"
                title="Add Project"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              {projects.map(proj => {
                const colorConfig = PROJECT_COLORS[proj.color] || PROJECT_COLORS.indigo;
                const projTaskCount = tasks.filter(t => t.projectId === proj.id).length;
                return (
                  <div
                    key={proj.id}
                    onClick={() => setActiveTab(proj.id)}
                    className={`group w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium cursor-pointer transition-colors ${
                      activeTab === proj.id ? 'bg-indigo-50 text-indigo-900 shadow-sm' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center space-x-3 truncate">
                      <span className={`w-2.5 h-2.5 rounded-full ${colorConfig.dot}`} />
                      <span className="truncate">{proj.name}</span>
                    </div>
                    <div className="flex items-center space-x-1">
                      <span className="text-xs text-slate-400 group-hover:text-slate-600">{projTaskCount}</span>
                      {projects.length > 1 && (
                        <button
                          onClick={(e) => handleDeleteProject(proj.id, e)}
                          className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-600 p-1 transition-opacity"
                          title="Delete Project"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sidebar Footer / Quick Stats */}
        <div className="p-4 m-4 bg-slate-50 border border-slate-200/80 rounded-xl space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-600 font-medium">
            <span>Overall Progress</span>
            <span>{totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0}%</span>
          </div>
          <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
            <div
              className="bg-indigo-600 h-2 rounded-full transition-all duration-500"
              style={{ width: `${totalTasksCount > 0 ? (completedTasksCount / totalTasksCount) * 100 : 0}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] text-slate-500 pt-1">
            <span>{completedTasksCount} completed</span>
            <span>{totalTasksCount - completedTasksCount} remaining</span>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        
        {/* TOP HEADER */}
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center space-x-4 w-full sm:w-auto">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                {activeTab === 'inbox' && 'All Tasks'}
                {activeTab === 'today' && 'Due Today'}
                {activeTab === 'upcoming' && 'Upcoming Tasks'}
                {activeTab === 'analytics' && 'Analytics & Performance'}
                {activeTab.startsWith('proj-') && (projects.find(p => p.id === activeTab)?.name || 'Project Tasks')}
              </h2>
              <p className="text-xs text-slate-500">
                {activeTab.startsWith('proj-') 
                  ? (projects.find(p => p.id === activeTab)?.description || 'Manage tasks for this project')
                  : 'Manage your daily workflows, projects, and priorities seamlessly.'
                }
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3 w-full sm:w-auto justify-between sm:justify-end">
            <button
              onClick={openNewTaskModal}
              className="flex items-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl font-medium text-sm shadow-sm shadow-indigo-200 transition-all hover:shadow-indigo-300"
            >
              <Plus className="w-4 h-4" />
              <span>New Task</span>
            </button>
          </div>
        </header>

        {/* CONTENT BODY */}
        <div className="p-6 max-w-7xl w-full mx-auto space-y-6">

          {activeTab === 'analytics' ? (
            /* ANALYTICS VIEW */
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Tasks</p>
                    <h3 className="text-2xl font-bold text-slate-900 mt-1">{totalTasksCount}</h3>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <ListTodo className="w-6 h-6" />
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Completed</p>
                    <h3 className="text-2xl font-bold text-emerald-600 mt-1">{completedTasksCount}</h3>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Urgent Priority</p>
                    <h3 className="text-2xl font-bold text-rose-600 mt-1">{urgentTasksCount}</h3>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Active Projects</p>
                    <h3 className="text-2xl font-bold text-slate-900 mt-1">{projects.length}</h3>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
                    <FolderKanban className="w-6 h-6" />
                  </div>
                </div>
              </div>

              {/* Detailed Breakdown */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
                  <h3 className="font-bold text-slate-900 text-lg">Project Status Overview</h3>
                  <div className="space-y-4 pt-2">
                    {projects.map(proj => {
                      const pTasks = tasks.filter(t => t.projectId === proj.id);
                      const pCompleted = pTasks.filter(t => t.status === 'completed').length;
                      const pct = pTasks.length > 0 ? Math.round((pCompleted / pTasks.length) * 100) : 0;
                      return (
                        <div key={proj.id} className="space-y-1.5">
                          <div className="flex justify-between text-sm font-medium">
                            <span className="text-slate-800">{proj.name}</span>
                            <span className="text-slate-500">{pCompleted} / {pTasks.length} ({pct}%)</span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                            <div className="bg-indigo-600 h-2.5 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
                  <h3 className="font-bold text-slate-900 text-lg">Priority Breakdown</h3>
                  <div className="space-y-3 pt-2">
                    {Object.entries(PRIORITIES).map(([key, pConfig]) => {
                      const count = tasks.filter(t => t.priority === key).length;
                      const pct = totalTasksCount > 0 ? Math.round((count / totalTasksCount) * 100) : 0;
                      return (
                        <div key={key} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                          <div className="flex items-center space-x-3">
                            <span className={`w-3 h-3 rounded-full ${pConfig.badge}`} />
                            <span className="font-medium text-sm text-slate-800">{pConfig.label}</span>
                          </div>
                          <div className="flex items-center space-x-3">
                            <span className="text-xs text-slate-500 font-medium">{pct}%</span>
                            <span className="text-sm font-bold text-slate-900 bg-white px-2.5 py-1 rounded-lg border border-slate-200">{count}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* TASK MANAGEMENT VIEW */
            <div className="space-y-4">
              
              {/* SEARCH & FILTERS BAR */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="relative w-full md:w-80">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search tasks, descriptions, tags..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-end">
                  {/* Priority Filter */}
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-semibold text-slate-400 uppercase">Priority:</span>
                    <select
                      value={priorityFilter}
                      onChange={(e) => setPriorityFilter(e.target.value)}
                      className="bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="all">All Priorities</option>
                      <option value="urgent">Urgent</option>
                      <option value="high">High</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </select>
                  </div>

                  {/* Status Filter */}
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-semibold text-slate-400 uppercase">Status:</span>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="all">All Statuses</option>
                      <option value="todo">To Do</option>
                      <option value="in-progress">In Progress</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>

                  {/* View Mode Switcher */}
                  <div className="flex bg-slate-100 p-1 rounded-xl">
                    <button
                      onClick={() => setViewMode('list')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${viewMode === 'list' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                    >
                      List View
                    </button>
                    <button
                      onClick={() => setViewMode('kanban')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${viewMode === 'kanban' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                    >
                      Kanban Board
                    </button>
                  </div>
                </div>
              </div>

              {/* TASK LIST OR KANBAN */}
              {filteredTasks.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center space-y-4">
                  <div className="w-16 h-16 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mx-auto shadow-inner">
                    <CheckSquare className="w-8 h-8" />
                  </div>
                  <div className="max-w-sm mx-auto">
                    <h3 className="text-lg font-bold text-slate-900">No tasks found</h3>
                    <p className="text-sm text-slate-500 mt-1">Get started by creating a new task or clearing your active filters.</p>
                  </div>
                  <button
                    onClick={openNewTaskModal}
                    className="inline-flex items-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-sm font-medium shadow-sm transition-all"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Task</span>
                  </button>
                </div>
              ) : viewMode === 'list' ? (
                /* LIST VIEW */
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm divide-y divide-slate-100 overflow-hidden">
                  {filteredTasks.map(task => {
                    const priorityConfig = PRIORITIES[task.priority] || PRIORITIES.medium;
                    const PriorityIcon = priorityConfig.icon;
                    const taskProject = projects.find(p => p.id === task.projectId);
                    const projColor = PROJECT_COLORS[taskProject?.color] || PROJECT_COLORS.indigo;
                    const isCompleted = task.status === 'completed';

                    return (
                      <div
                        key={task.id}
                        className={`p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-slate-50/80 transition-colors ${
                          isCompleted ? 'bg-slate-50/50 opacity-75' : ''
                        }`}
                      >
                        <div className="flex items-start space-x-4 w-full sm:w-auto">
                          <button
                            onClick={() => handleToggleStatus(task.id)}
                            className={`mt-0.5 w-6 h-6 rounded-lg flex items-center justify-center border transition-colors shrink-0 ${
                              isCompleted 
                                ? 'bg-emerald-500 border-emerald-500 text-white' 
                                : 'border-slate-300 hover:border-indigo-600 bg-white'
                            }`}
                          >
                            {isCompleted && <Check className="w-4 h-4" />}
                          </button>

                          <div className="space-y-1.5 flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className={`font-semibold text-base text-slate-900 truncate ${isCompleted ? 'line-through text-slate-400' : ''}`}>
                                {task.title}
                              </h3>
                              
                              {/* Priority Badge */}
                              <span className={`inline-flex items-center space-x-1.5 text-xs font-medium px-2.5 py-0.5 rounded-full border ${priorityConfig.bg}`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${priorityConfig.badge}`} />
                                <span>{priorityConfig.label}</span>
                              </span>

                              {/* Project Tag */}
                              {taskProject && (
                                <span className={`inline-flex items-center space-x-1.5 text-xs font-medium px-2.5 py-0.5 rounded-full border ${projColor.bg}`}>
                                  <span className={`w-1.5 h-1.5 rounded-full ${projColor.dot}`} />
                                  <span>{taskProject.name}</span>
                                </span>
                              )}
                            </div>

                            {task.description && (
                              <p className={`text-sm text-slate-600 line-clamp-1 ${isCompleted ? 'text-slate-400' : ''}`}>
                                {task.description}
                              </p>
                            )}

                            {/* Tags & Subtasks info */}
                            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-500">
                              {task.dueDate && (
                                <div className="flex items-center space-x-1 text-slate-500">
                                  <Calendar className="w-3.5 h-3.5" />
                                  <span>{task.dueDate}</span>
                                </div>
                              )}

                              {task.subtasks && task.subtasks.length > 0 && (
                                <div className="flex items-center space-x-1 text-slate-500">
                                  <CheckSquare className="w-3.5 h-3.5" />
                                  <span>
                                    {task.subtasks.filter(s => s.completed).length}/{task.subtasks.length} subtasks
                                  </span>
                                </div>
                              )}

                              {task.tags && task.tags.map((tag, idx) => (
                                <span key={idx} className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md text-[11px] font-medium">
                                  #{tag}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center space-x-2 self-end sm:self-center shrink-0">
                          <button
                            onClick={() => openEditTaskModal(task)}
                            className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 rounded-xl transition-colors"
                            title="Edit Task"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteTask(task.id)}
                            className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                            title="Delete Task"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* KANBAN BOARD VIEW */
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
                  {['todo', 'in-progress', 'completed'].map(statusKey => {
                    const statusTitles = {
                      'todo': { label: 'To Do', color: 'bg-slate-200 text-slate-700' },
                      'in-progress': { label: 'In Progress', color: 'bg-indigo-100 text-indigo-700' },
                      'completed': { label: 'Completed', color: 'bg-emerald-100 text-emerald-700' }
                    };
                    const colTasks = filteredTasks.filter(t => t.status === statusKey);

                    return (
                      <div key={statusKey} className="bg-slate-100/80 rounded-2xl p-4 border border-slate-200/80 space-y-4">
                        <div className="flex items-center justify-between px-2">
                          <div className="flex items-center space-x-2">
                            <span className={`text-xs font-bold px-2.5 py-1 rounded-lg ${statusTitles[statusKey].color}`}>
                              {statusTitles[statusKey].label}
                            </span>
                            <span className="text-xs font-semibold text-slate-500">{colTasks.length}</span>
                          </div>
                          {statusKey === 'todo' && (
                            <button onClick={openNewTaskModal} className="text-slate-400 hover:text-indigo-600 p-1">
                              <Plus className="w-4 h-4" />
                            </button>
                          )}
                        </div>

                        <div className="space-y-3">
                          {colTasks.map(task => {
                            const priorityConfig = PRIORITIES[task.priority] || PRIORITIES.medium;
                            const taskProject = projects.find(p => p.id === task.projectId);
                            const projColor = PROJECT_COLORS[taskProject?.color] || PROJECT_COLORS.indigo;

                            return (
                              <div
                                key={task.id}
                                className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3 hover:shadow-md transition-all group"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <h4 className="font-semibold text-sm text-slate-900 leading-snug">{task.title}</h4>
                                  <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button onClick={() => openEditTaskModal(task)} className="text-slate-400 hover:text-indigo-600 p-1">
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    <button onClick={() => handleDeleteTask(task.id)} className="text-slate-400 hover:text-rose-600 p-1">
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>

                                {task.description && (
                                  <p className="text-xs text-slate-500 line-clamp-2">{task.description}</p>
                                )}

                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                  <span className={`inline-flex items-center space-x-1 text-[11px] font-medium px-2 py-0.5 rounded-md border ${priorityConfig.bg}`}>
                                    <span className={`w-1.5 h-1.5 rounded-full ${priorityConfig.badge}`} />
                                    <span>{priorityConfig.label}</span>
                                  </span>

                                  {taskProject && (
                                    <span className={`inline-flex items-center space-x-1 text-[11px] font-medium px-2 py-0.5 rounded-md border ${projColor.bg}`}>
                                      <span className={`w-1.5 h-1.5 rounded-full ${projColor.dot}`} />
                                      <span>{taskProject.name}</span>
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-400">
                                  <span>{task.dueDate}</span>
                                  <button
                                    onClick={() => {
                                      const next = statusKey === 'todo' ? 'in-progress' : statusKey === 'in-progress' ? 'completed' : 'todo';
                                      setTasks(tasks.map(t => t.id === task.id ? { ...t, status: next } : t));
                                    }}
                                    className="text-indigo-600 font-semibold hover:underline"
                                  >
                                    Move &rarr;
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

            </div>
          )}

        </div>
      </main>

      {/* TASK MODAL */}
      {isTaskModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in duration-200">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
              <h3 className="font-bold text-slate-900 text-lg">
                {editingTask ? 'Edit Task' : 'Create New Task'}
              </h3>
              <button onClick={closeTaskModal} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTask} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Task Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Implement payment gateway integration"
                  value={taskForm.title}
                  onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Description</label>
                <textarea
                  rows="3"
                  placeholder="Add details, requirements, or links..."
                  value={taskForm.description}
                  onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Project</label>
                  <select
                    value={taskForm.projectId}
                    onChange={(e) => setTaskForm({ ...taskForm, projectId: e.target.value })}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {projects.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Priority</label>
                  <select
                    value={taskForm.priority}
                    onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="urgent">Urgent 🚨</option>
                    <option value="high">High ⚡</option>
                    <option value="medium">Medium 📌</option>
                    <option value="low">Low ☕</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Due Date</label>
                  <input
                    type="date"
                    value={taskForm.dueDate}
                    onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Tags (comma separated)</label>
                  <input
                    type="text"
                    placeholder="Frontend, Bug, V2"
                    value={taskForm.tagsStr}
                    onChange={(e) => setTaskForm({ ...taskForm, tagsStr: e.target.value })}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {/* Subtasks Builder */}
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-600 uppercase">Checklist / Subtasks</label>
                  <button
                    type="button"
                    onClick={() => {
                      const newSub = { id: 'sub-' + Date.now(), title: '', completed: false };
                      setTaskForm({ ...taskForm, subtasks: [...taskForm.subtasks, newSub] });
                    }}
                    className="text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    + Add Subtask
                  </button>
                </div>

                <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {taskForm.subtasks.map((sub, index) => (
                    <div key={sub.id || index} className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        checked={sub.completed}
                        onChange={(e) => {
                          const updated = [...taskForm.subtasks];
                          updated[index].completed = e.target.checked;
                          setTaskForm({ ...taskForm, subtasks: updated });
                        }}
                        className="w-4 h-4 text-indigo-600 rounded border-slate-300"
                      />
                      <input
                        type="text"
                        placeholder={`Subtask ${index + 1}`}
                        value={sub.title}
                        onChange={(e) => {
                          const updated = [...taskForm.subtasks];
                          updated[index].title = e.target.value;
                          setTaskForm({ ...taskForm, subtasks: updated });
                        }}
                        className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setTaskForm({ ...taskForm, subtasks: taskForm.subtasks.filter((_, i) => i !== index) });
                        }}
                        className="text-slate-400 hover:text-rose-600 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeTaskModal}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-medium shadow-sm transition-all"
                >
                  {editingTask ? 'Save Changes' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PROJECT MODAL */}
      {isProjectModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in duration-200">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
              <h3 className="font-bold text-slate-900 text-lg">Create New Project</h3>
              <button onClick={() => setIsProjectModalOpen(false)} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProject} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Project Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., 🚀 Mobile App Revamp"
                  value={projectForm.name}
                  onChange={(e) => setProjectForm({ ...projectForm, name: e.target.value })}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Description</label>
                <textarea
                  rows="2"
                  placeholder="Brief description of project goals..."
                  value={projectForm.description}
                  onChange={(e) => setProjectForm({ ...projectForm, description: e.target.value })}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Color Theme</label>
                <div className="flex items-center space-x-3 pt-1">
                  {Object.keys(PROJECT_COLORS).map(colorKey => {
                    const cConfig = PROJECT_COLORS[colorKey];
                    return (
                      <button
                        key={colorKey}
                        type="button"
                        onClick={() => setProjectForm({ ...projectForm, color: colorKey })}
                        className={`w-8 h-8 rounded-full ${cConfig.dot} transition-transform ${
                          projectForm.color === colorKey ? 'ring-4 ring-indigo-200 scale-110' : 'opacity-70 hover:opacity-100'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsProjectModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-medium shadow-sm transition-all"
                >
                  Create Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
