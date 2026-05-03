/* eslint-disable react/prop-types */
import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "./api";

const statuses = ["Todo", "In Progress", "Done"];
const priorities = ["Low", "Medium", "High"];
const emptyProject = { name: "", description: "", memberIds: [] };
const emptyTask = {
  title: "",
  description: "",
  project: "",
  assignedUsers: [],
  status: "Todo",
  dueDate: "",
  priority: "Medium",
};

function getError(error) {
  if (!error?.response) {
    return "Backend is not reachable. Make sure the server is running on port 5000.";
  }

  return error.response.data?.message || "Request failed";
}

function clearStoredSession() {
  localStorage.removeItem("teamTaskToken");
  localStorage.removeItem("teamTaskUser");
}

function Label({ children }) {
  return <label className="mb-1 mt-3 block text-sm font-semibold text-slate-700">{children}</label>;
}

function Input({ value, onChange, type = "text", required = true, placeholder = "" }) {
  return (
    <input
      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-700"
      type={type}
      value={value}
      placeholder={placeholder}
      required={required}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

function Select({ value, onChange, children, required = false }) {
  return (
    <select
      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-700"
      value={value}
      required={required}
      onChange={(event) => onChange(event.target.value)}
    >
      {children}
    </select>
  );
}

function MultiSelect({ values, options, onChange }) {
  const toggle = (id) => {
    onChange(values.includes(id) ? values.filter((value) => value !== id) : [...values, id]);
  };

  return (
    <div className="max-h-44 overflow-auto rounded-md border border-slate-300 bg-white p-2">
      {options.map((option) => (
        <label className="flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-slate-100" key={option._id}>
          <input type="checkbox" checked={values.includes(option._id)} onChange={() => toggle(option._id)} />
          <span className="font-medium">{option.name}</span>
          <span className="text-xs text-slate-500">{option.role}</span>
        </label>
      ))}
      {!options.length && <p className="px-2 py-1 text-sm text-slate-500">No users available.</p>}
    </div>
  );
}

function AuthScreen({ onSession }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "Member" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const endpoint = mode === "login" ? "/auth/login" : "/auth/signup";
      const payload = mode === "login" ? { email: form.email, password: form.password } : form;
      const { data } = await api.post(endpoint, payload);
      localStorage.setItem("teamTaskToken", data.token);
      localStorage.setItem("teamTaskUser", JSON.stringify(data.user));
      onSession(data.user);
    } catch (error) {
      setError(getError(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10">
      <section className="mx-auto grid max-w-5xl overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm md:grid-cols-[1fr_420px]">
        <div className="bg-slate-800 p-8 text-white md:p-10">
          <p className="text-sm font-semibold uppercase tracking-wide text-teal-200">Team Task Manager</p>
          <h1 className="mt-4 text-3xl font-semibold leading-tight md:text-4xl">
            Plan projects, manage teams, and track delivery in one focused workspace.
          </h1>
          <div className="mt-10 grid gap-3 text-sm text-slate-200">
            <p>Admins create projects, manage teams, and assign tasks.</p>
            <p>Members view assigned work and update task status only.</p>
            <p>Dashboard cards and kanban columns stay connected to MongoDB.</p>
          </div>
        </div>

        <form onSubmit={submit} className="p-6 md:p-8">
          <div className="mb-6 flex rounded-md border border-slate-200 bg-slate-100 p-1">
            {["login", "signup"].map((item) => (
              <button
                className={`flex-1 rounded px-3 py-2 text-sm font-semibold ${mode === item ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
                key={item}
                type="button"
                onClick={() => setMode(item)}
              >
                {item === "login" ? "Login" : "Signup"}
              </button>
            ))}
          </div>

          {mode === "signup" && (
            <>
              <Label>Name</Label>
              <Input value={form.name} onChange={(name) => setForm({ ...form, name })} />
            </>
          )}

          <Label>Email</Label>
          <Input type="email" value={form.email} onChange={(email) => setForm({ ...form, email })} />

          <Label>Password</Label>
          <Input type="password" value={form.password} onChange={(password) => setForm({ ...form, password })} />

          {mode === "signup" && (
            <>
              <Label>Role</Label>
              <Select value={form.role} onChange={(role) => setForm({ ...form, role })}>
                <option>Member</option>
                <option>Admin</option>
              </Select>
            </>
          )}

          {error && <p className="mt-4 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

          <button
            className="mt-5 w-full rounded-md bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            disabled={loading}
          >
            {loading ? "Please wait..." : mode === "login" ? "Login" : "Create account"}
          </button>
        </form>
      </section>
    </main>
  );
}

function App() {
  const [user, setUser] = useState(() => {
    const token = localStorage.getItem("teamTaskToken");
    const saved = localStorage.getItem("teamTaskUser");

    if (!token || !saved) {
      clearStoredSession();
      return null;
    }

    try {
      return JSON.parse(saved);
    } catch {
      clearStoredSession();
      return null;
    }
  });
  const [activeView, setActiveView] = useState("Dashboard");
  const [users, setUsers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [filters, setFilters] = useState({ status: "", project: "", user: "" });
  const [projectForm, setProjectForm] = useState(emptyProject);
  const [taskForm, setTaskForm] = useState(emptyTask);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const isAdmin = user?.role === "Admin";
  const navItems = isAdmin ? ["Dashboard", "Projects", "Tasks"] : ["Dashboard", "Tasks"];

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
      const [projectsRes, tasksRes, dashboardRes, usersRes] = await Promise.all([
        api.get("/projects"),
        api.get("/tasks", { params }),
        api.get("/dashboard"),
        isAdmin ? api.get("/users") : Promise.resolve({ data: [] }),
      ]);

      setProjects(projectsRes.data);
      setTasks(tasksRes.data);
      setDashboard(dashboardRes.data);
      setUsers(usersRes.data);
    } catch (error) {
      if (error?.response?.status === 401) {
        clearStoredSession();
        setUser(null);
        setMessage("");
        return;
      }

      setMessage(getError(error));
    } finally {
      setLoading(false);
    }
  }, [filters, isAdmin, user]);

  useEffect(() => {
    if (!isAdmin && activeView === "Projects") {
      setActiveView("Tasks");
      return;
    }

    loadData();
  }, [activeView, isAdmin, loadData]);

  const createProject = async (event) => {
    event.preventDefault();
    setMessage("");

    try {
      await api.post("/projects", projectForm);
      setProjectForm(emptyProject);
      setMessage("Project created successfully.");
      loadData();
    } catch (error) {
      setMessage(getError(error));
    }
  };

  const createTask = async (event) => {
    event.preventDefault();
    setMessage("");

    try {
      await api.post("/tasks", taskForm);
      setTaskForm(emptyTask);
      setMessage("Task created successfully.");
      loadData();
    } catch (error) {
      setMessage(getError(error));
    }
  };

  const updateTaskStatus = async (taskId, status) => {
    try {
      await api.patch(`/tasks/${taskId}/status`, { status });
      loadData();
    } catch (error) {
      setMessage(getError(error));
    }
  };

  const deleteTask = async (taskId) => {
    try {
      await api.delete(`/tasks/${taskId}`);
      loadData();
    } catch (error) {
      setMessage(getError(error));
    }
  };

  const removeMember = async (projectId, memberId) => {
    try {
      await api.delete(`/projects/${projectId}/members/${memberId}`);
      loadData();
    } catch (error) {
      setMessage(getError(error));
    }
  };

  const logout = () => {
    clearStoredSession();
    setUser(null);
  };

  const selectedProjectMembers = useMemo(() => {
    const project = projects.find((item) => item._id === taskForm.project);
    return project?.members?.length ? project.members : [];
  }, [projects, taskForm.project]);

  if (!user) return <AuthScreen onSession={setUser} />;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-slate-700 bg-slate-800 p-5 text-white lg:block">
        <h1 className="text-xl font-semibold">Team Tasks</h1>
        <nav className="mt-8 grid gap-2">
          {navItems.map((item) => (
            <button
              className={`rounded-md px-3 py-2 text-left text-sm font-semibold ${activeView === item ? "bg-teal-700" : "text-slate-200 hover:bg-white/10"}`}
              key={item}
              onClick={() => setActiveView(item)}
            >
              {item}
            </button>
          ))}
        </nav>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-10 border-b border-slate-200 bg-white px-4 py-3 md:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{activeView}</p>
              <h2 className="text-xl font-semibold text-slate-900">Welcome, {user.name}</h2>
            </div>
            <div className="flex items-center gap-3">
              <span className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-semibold">{user.role}</span>
              <button className="rounded-md bg-slate-800 px-3 py-2 text-sm font-semibold text-white" onClick={logout}>
                Logout
              </button>
            </div>
          </div>
          <nav className="mt-3 flex gap-2 lg:hidden">
            {navItems.map((item) => (
              <button
                className={`rounded-md px-3 py-2 text-sm font-semibold ${activeView === item ? "bg-teal-700 text-white" : "bg-slate-100 text-slate-700"}`}
                key={item}
                onClick={() => setActiveView(item)}
              >
                {item}
              </button>
            ))}
          </nav>
        </header>

        <main className="p-4 md:p-6">
          {message && <div className="mb-4 rounded-md border border-slate-200 bg-white px-4 py-3 text-sm">{message}</div>}
          {activeView === "Dashboard" && <Dashboard dashboard={dashboard} tasks={tasks} loading={loading} />}
          {activeView === "Projects" && (
            <Projects
              isAdmin={isAdmin}
              users={users}
              projects={projects}
              form={projectForm}
              setForm={setProjectForm}
              onSubmit={createProject}
              onRemoveMember={removeMember}
            />
          )}
          {activeView === "Tasks" && (
            <Tasks
              isAdmin={isAdmin}
              users={users}
              projects={projects}
              tasks={tasks}
              filters={filters}
              setFilters={setFilters}
              isMemberView={!isAdmin}
              taskForm={taskForm}
              setTaskForm={setTaskForm}
              selectedProjectMembers={selectedProjectMembers}
              onSubmit={createTask}
              onStatus={updateTaskStatus}
              onDelete={deleteTask}
            />
          )}
        </main>
      </div>
    </div>
  );
}

function Dashboard({ dashboard, tasks, loading }) {
  const cards = [
    ["Total tasks", dashboard?.totalTasks ?? 0],
    ["Completed", dashboard?.completedTasks ?? 0],
    ["Pending", dashboard?.pendingTasks ?? 0],
    ["Overdue", dashboard?.overdueTasks ?? 0],
  ];
  const max = Math.max(...Object.values(dashboard?.statusCounts || { Todo: 0 }), 1);

  return (
    <section>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {cards.map(([label, value]) => (
          <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm" key={label}>
            <p className="text-sm font-semibold text-slate-500">{label}</p>
            <p className="mt-2 text-3xl font-semibold text-slate-900">{loading ? "..." : value}</p>
          </div>
        ))}
      </div>
      <div className="mt-6 grid gap-4 xl:grid-cols-[1fr_420px]">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="font-semibold text-slate-900">Status overview</h3>
          <div className="mt-5 grid gap-4">
            {statuses.map((status) => {
              const value = dashboard?.statusCounts?.[status] || 0;
              return (
                <div key={status}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-semibold">{status}</span>
                    <span>{value}</span>
                  </div>
                  <div className="h-3 overflow-hidden rounded bg-slate-200">
                    <div className="h-full bg-teal-700" style={{ width: `${(value / max) * 100}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="font-semibold text-slate-900">Upcoming work</h3>
          <div className="mt-4 grid gap-3">
            {tasks.slice(0, 5).map((task) => (
              <div className="rounded-md border border-slate-200 p-3" key={task._id}>
                <p className="text-sm font-semibold text-slate-900">{task.title}</p>
                <p className="text-xs text-slate-500">{task.project?.name || "No project"} | {task.status}</p>
              </div>
            ))}
            {!tasks.length && <p className="text-sm text-slate-500">No tasks found.</p>}
          </div>
        </div>
      </div>
    </section>
  );
}

function Projects({ isAdmin, users, projects, form, setForm, onSubmit, onRemoveMember }) {
  return (
    <section className="grid gap-5 xl:grid-cols-[380px_1fr]">
      {isAdmin && (
        <form className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm" onSubmit={onSubmit}>
          <h3 className="font-semibold text-slate-900">Create project</h3>
          <Label>Name</Label>
          <Input value={form.name} onChange={(name) => setForm({ ...form, name })} />
          <Label>Description</Label>
          <textarea
            className="h-24 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-700"
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
          />
          <Label>Members</Label>
          <MultiSelect values={form.memberIds} options={users} onChange={(memberIds) => setForm({ ...form, memberIds })} />
          <button className="mt-4 w-full rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white">Create project</button>
        </form>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {projects.map((project) => (
          <article className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm" key={project._id}>
            <h3 className="text-lg font-semibold text-slate-900">{project.name}</h3>
            <p className="mt-2 min-h-10 text-sm text-slate-500">{project.description || "No description"}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {(project.members || []).map((member) => (
                <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold" key={member._id}>
                  {member.name}
                  {isAdmin && (
                    <button className="ml-2 text-rose-700" onClick={() => onRemoveMember(project._id, member._id)}>
                      x
                    </button>
                  )}
                </span>
              ))}
            </div>
          </article>
        ))}
        {!projects.length && <p className="text-sm text-slate-500">No projects available.</p>}
      </div>
    </section>
  );
}

function Tasks({ isAdmin, users, projects, tasks, filters, setFilters, isMemberView, taskForm, setTaskForm, selectedProjectMembers, onSubmit, onStatus, onDelete }) {
  return (
    <section>
      <div className={`mb-5 grid gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm ${isMemberView ? "md:grid-cols-2" : "md:grid-cols-3"}`}>
        <Select value={filters.project} onChange={(project) => setFilters({ ...filters, project })}>
          <option value="">All projects</option>
          {projects.map((project) => (
            <option value={project._id} key={project._id}>{project.name}</option>
          ))}
        </Select>
        <Select value={filters.status} onChange={(status) => setFilters({ ...filters, status })}>
          <option value="">All statuses</option>
          {statuses.map((status) => <option key={status}>{status}</option>)}
        </Select>
        {!isMemberView && (
          <Select value={filters.user} onChange={(selectedUser) => setFilters({ ...filters, user: selectedUser })}>
            <option value="">All users</option>
            {users.map((person) => <option value={person._id} key={person._id}>{person.name}</option>)}
          </Select>
        )}
      </div>

      {isAdmin && (
        <form className="mb-5 rounded-lg border border-slate-200 bg-white p-5 shadow-sm" onSubmit={onSubmit}>
          <h3 className="font-semibold text-slate-900">Create task</h3>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <div>
              <Label>Title</Label>
              <Input value={taskForm.title} onChange={(title) => setTaskForm({ ...taskForm, title })} />
            </div>
            <div>
              <Label>Project</Label>
              <Select required value={taskForm.project} onChange={(project) => setTaskForm({ ...taskForm, project, assignedUsers: [] })}>
                <option value="">Select project</option>
                {projects.map((project) => <option value={project._id} key={project._id}>{project.name}</option>)}
              </Select>
            </div>
            <div>
              <Label>Due date</Label>
              <Input type="date" value={taskForm.dueDate} onChange={(dueDate) => setTaskForm({ ...taskForm, dueDate })} />
            </div>
            <div>
              <Label>Priority</Label>
              <Select value={taskForm.priority} onChange={(priority) => setTaskForm({ ...taskForm, priority })}>
                {priorities.map((priority) => <option key={priority}>{priority}</option>)}
              </Select>
            </div>
          </div>
          <Label>Description</Label>
          <textarea
            className="h-20 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-700"
            value={taskForm.description}
            onChange={(event) => setTaskForm({ ...taskForm, description: event.target.value })}
          />
          <Label>Assigned users</Label>
          <MultiSelect values={taskForm.assignedUsers} options={selectedProjectMembers} onChange={(assignedUsers) => setTaskForm({ ...taskForm, assignedUsers })} />
          <button className="mt-4 rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white">Create task</button>
        </form>
      )}

      <div className="grid gap-4 xl:grid-cols-3">
        {statuses.map((status) => (
          <div className="rounded-lg border border-slate-200 bg-slate-200 p-3" key={status}>
            <div className="mb-3 flex items-center justify-between px-1">
              <h3 className="font-semibold text-slate-900">{status}</h3>
              <span className="rounded bg-white px-2 py-1 text-xs font-semibold">{tasks.filter((task) => task.status === status).length}</span>
            </div>
            <div className="grid gap-3">
              {tasks.filter((task) => task.status === status).map((task) => (
                <TaskCard key={task._id} task={task} isAdmin={isAdmin} onStatus={onStatus} onDelete={onDelete} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function TaskCard({ task, isAdmin, onStatus, onDelete }) {
  const priorityClass =
    task.priority === "High"
      ? "bg-rose-100 text-rose-800"
      : task.priority === "Medium"
        ? "bg-amber-100 text-amber-800"
        : "bg-emerald-100 text-emerald-800";

  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <h4 className="font-semibold text-slate-900">{task.title}</h4>
        <span className={`rounded px-2 py-1 text-xs font-semibold ${priorityClass}`}>{task.priority}</span>
      </div>
      <p className="mt-2 text-sm text-slate-500">{task.description || "No description"}</p>
      <div className="mt-3 grid gap-1 text-xs text-slate-500">
        <p>Project: {task.project?.name || "Unassigned"}</p>
        <p>Due: {new Date(task.dueDate).toLocaleDateString()}</p>
        <p>Assigned: {(task.assignedUsers || []).map((person) => person.name).join(", ")}</p>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Select value={task.status} onChange={(status) => onStatus(task._id, status)}>
          {statuses.map((status) => <option key={status}>{status}</option>)}
        </Select>
        {isAdmin && (
          <button className="rounded-md border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700" onClick={() => onDelete(task._id)}>
            Delete
          </button>
        )}
      </div>
    </article>
  );
}

export default App;
