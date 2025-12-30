import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { LandingHeader } from '@/components/LandingHeader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { 
  FolderKanban, 
  CheckCircle2, 
  Calendar, 
  Users, 
  FileText, 
  BarChart3,
  Zap,
  Shield,
  Target,
  ArrowRight,
  TrendingUp,
  Infinity,
  MessageSquare,
  Code,
  Layers,
  Workflow,
  Star,
  Rocket,
  Palette,
  Play,
  Check,
  Github,
  Twitter,
  Linkedin,
  HelpCircle,
  CreditCard,
  Sparkles,
  Building2,
  Clock
} from 'lucide-react';

const features = [
  {
    icon: Target,
    title: 'Project Management',
    description: 'Organize your projects with ease. Track milestones, set deadlines, and manage resources all in one place.',
    gradient: 'from-primary/30 via-primary/10 to-transparent',
    iconBg: 'from-primary/20 to-primary/5',
    hoverBorderColor: 'hover:border-primary/50',
    hoverGlowColor: 'hover:shadow-[0_0_20px_hsl(168_84%_50%_/_0.3)]',
  },
  {
    icon: CheckCircle2,
    title: 'Task Tracking',
    description: 'Create, assign, and track tasks with real-time updates. Never miss a deadline with smart notifications.',
    gradient: 'from-green-500/30 via-green-500/10 to-transparent',
    iconBg: 'from-green-500/20 to-green-500/5',
    hoverBorderColor: 'hover:border-green-500/50',
    hoverGlowColor: 'hover:shadow-[0_0_20px_hsl(142_71%_45%_/_0.3)]',
  },
  {
    icon: Calendar,
    title: 'Scheduling & Meetings',
    description: 'Schedule meetings, set reminders, and integrate with your calendar. Built-in video conferencing support.',
    gradient: 'from-blue-500/30 via-blue-500/10 to-transparent',
    iconBg: 'from-blue-500/20 to-blue-500/5',
    hoverBorderColor: 'hover:border-blue-500/50',
    hoverGlowColor: 'hover:shadow-[0_0_20px_hsl(217_91%_60%_/_0.3)]',
  },
  {
    icon: Users,
    title: 'Team Collaboration',
    description: 'Work seamlessly with your team. Share files, chat in real-time, and collaborate on projects.',
    gradient: 'from-purple-500/30 via-purple-500/10 to-transparent',
    iconBg: 'from-purple-500/20 to-purple-500/5',
    hoverBorderColor: 'hover:border-purple-500/50',
    hoverGlowColor: 'hover:shadow-[0_0_20px_hsl(258_90%_66%_/_0.3)]',
  },
  {
    icon: FileText,
    title: 'Rich Notes',
    description: 'Take detailed notes with rich text editing. Organize your thoughts and ideas with ease.',
    gradient: 'from-orange-500/30 via-orange-500/10 to-transparent',
    iconBg: 'from-orange-500/20 to-orange-500/5',
    hoverBorderColor: 'hover:border-orange-500/50',
    hoverGlowColor: 'hover:shadow-[0_0_20px_hsl(25_95%_53%_/_0.3)]',
  },
  {
    icon: BarChart3,
    title: 'Analytics & Insights',
    description: 'Get insights into your productivity with detailed analytics and performance metrics.',
    gradient: 'from-cyan-500/30 via-cyan-500/10 to-transparent',
    iconBg: 'from-cyan-500/20 to-cyan-500/5',
    hoverBorderColor: 'hover:border-cyan-500/50',
    hoverGlowColor: 'hover:shadow-[0_0_20px_hsl(188_94%_43%_/_0.3)]',
  },
];

const benefits = [
  {
    icon: Zap,
    title: 'Lightning Fast',
    description: 'Built for speed and efficiency. Get things done faster with our optimized interface.',
    stat: '99.9%',
    statLabel: 'Uptime',
    color: 'text-yellow-400',
  },
  {
    icon: Shield,
    title: 'Secure & Private',
    description: 'Your data is encrypted and secure. We take privacy seriously and protect your information.',
    stat: '256-bit',
    statLabel: 'Encryption',
    color: 'text-green-400',
  },
  {
    icon: Infinity,
    title: 'Scalable',
    description: 'Grows with your team. From startups to enterprises, TaskFlow scales to meet your needs.',
    stat: '∞',
    statLabel: 'Unlimited',
    color: 'text-purple-400',
  },
];

const stats = [
  { value: '10K+', label: 'Active Users', icon: Users },
  { value: '50K+', label: 'Projects Managed', icon: FolderKanban },
  { value: '1M+', label: 'Tasks Completed', icon: CheckCircle2 },
  { value: '99.9%', label: 'Uptime', icon: TrendingUp },
];

const useCases = [
  {
    icon: Workflow,
    title: 'Project Planning',
    description: 'Plan and execute projects from start to finish with comprehensive tools.',
  },
  {
    icon: MessageSquare,
    title: 'Team Communication',
    description: 'Keep your team aligned with real-time chat and notifications.',
  },
  {
    icon: Layers,
    title: 'Resource Management',
    description: 'Track and allocate resources efficiently across all projects.',
  },
  {
    icon: Code,
    title: 'Development Teams',
    description: 'Perfect for agile development teams managing sprints and releases.',
  },
];

const testimonials = [
  {
    name: 'Sarah Chen',
    role: 'Product Manager',
    company: 'TechCorp',
    content: 'TaskFlow transformed how our team collaborates. Everything we need is in one place.',
    rating: 5,
  },
  {
    name: 'Marcus Johnson',
    role: 'Engineering Lead',
    company: 'DevStudio',
    content: 'The best project management tool we\'ve used. Clean, fast, and incredibly powerful.',
    rating: 5,
  },
  {
    name: 'Emily Rodriguez',
    role: 'Design Director',
    company: 'CreativeLab',
    content: 'Intuitive design meets powerful features. Our productivity has skyrocketed.',
    rating: 5,
  },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-background overflow-x-hidden">
      <LandingHeader />
      
      {/* Hero Section */}
      <section className="relative min-h-[calc(100vh-4rem)] sm:min-h-[calc(100vh-5rem)] flex items-center pt-40 pb-24 sm:pt-48 sm:pb-32">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-transparent" />
        
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative w-full">
          <div className="max-w-5xl mx-auto">
            <motion.div
              initial={{ opacity: 1, y: 0 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center mb-12"
            >
              {/* Coming Soon Badge */}
              <motion.div
                initial={{ opacity: 1, scale: 1 }}
                animate={{ opacity: 1, scale: 1 }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/30 mb-6"
              >
                <Clock className="w-4 h-4 text-primary" />
                <span className="text-sm font-semibold text-primary">Coming Soon</span>
              </motion.div>

              <motion.h1
                initial={{ opacity: 1, y: 0 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-5xl sm:text-6xl lg:text-7xl font-bold text-foreground mb-6 leading-tight"
              >
                The Complete Project{' '}
                <span className="text-gradient bg-gradient-to-r from-primary to-[hsl(180_70%_45%)] bg-clip-text text-transparent">
                  Management Platform
                </span>
              </motion.h1>
              
              <motion.p
                initial={{ opacity: 1, y: 0 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-xl sm:text-2xl text-muted-foreground mb-10 max-w-3xl mx-auto leading-relaxed"
              >
                TaskFlow is coming soon! Join the waitlist to be among the first to experience a project management platform built for modern teams who value efficiency and simplicity.
              </motion.p>

              <motion.div
                initial={{ opacity: 1, y: 0 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16"
              >
                <Link to="/auth">
                  <Button 
                    size="lg" 
                    className="bg-primary hover:bg-primary/90 text-primary-foreground text-lg px-10 h-14 shadow-glow hover:shadow-glow-lg transition-all"
                  >
                    Join Waitlist
                    <ArrowRight className="ml-2 w-5 h-5" />
                  </Button>
                </Link>
              </motion.div>
            </motion.div>

            {/* Stats Grid */}
            <motion.div
              initial={{ opacity: 1, y: 0 }}
              animate={{ opacity: 1, y: 0 }}
              className="grid grid-cols-2 lg:grid-cols-4 gap-4 max-w-4xl mx-auto"
            >
              {stats.map((stat, index) => (
                <Card key={index} className="p-6 bg-card/50 backdrop-blur-sm border-border/50 text-center">
                  <div className="flex items-center justify-center mb-2">
                    <stat.icon className="w-5 h-5 text-primary mr-2" />
                    <div className="text-3xl sm:text-4xl font-bold text-foreground">{stat.value}</div>
                  </div>
                  <div className="text-sm text-muted-foreground">{stat.label}</div>
                </Card>
              ))}
            </motion.div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-24 sm:py-32 relative">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 1, y: 0 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="text-center max-w-3xl mx-auto mb-20"
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-6">
              <Palette className="w-4 h-4 text-primary" />
              <span className="text-sm font-semibold text-primary">Features</span>
            </div>
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-foreground mb-6">
              Everything You Need
            </h2>
            <p className="text-lg sm:text-xl text-muted-foreground">
              Powerful features designed to help your team work smarter.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {features.map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 1, y: 0 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                className="group relative"
              >
                <Card className={`h-full p-8 bg-card/50 backdrop-blur-sm border-border/50 ${feature.hoverBorderColor} transition-all duration-300 ${feature.hoverGlowColor} overflow-hidden relative`}>
                  <div className={`absolute inset-0 bg-gradient-to-br ${feature.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />
                  <div className="relative z-10">
                    <div className={`inline-flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-br ${feature.iconBg} mb-4`}>
                      <feature.icon className="w-6 h-6 text-primary" />
                    </div>
                    <h3 className="text-xl font-bold text-foreground mb-3">{feature.title}</h3>
                    <p className="text-muted-foreground leading-relaxed">{feature.description}</p>
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="py-24 sm:py-32 bg-card/30 relative">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 1, y: 0 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="text-center max-w-3xl mx-auto mb-20"
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-6">
              <Building2 className="w-4 h-4 text-primary" />
              <span className="text-sm font-semibold text-primary">About</span>
            </div>
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-foreground mb-6">
              About TaskFlow
            </h2>
            <p className="text-lg sm:text-xl text-muted-foreground mb-12">
              We're building the future of project management.
            </p>
          </motion.div>

          <div className="max-w-4xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
              <Card className="p-8 bg-card/50 backdrop-blur-sm border-border/50">
                <h3 className="text-2xl font-bold text-foreground mb-4">Our Mission</h3>
                <p className="text-muted-foreground leading-relaxed">
                  TaskFlow was born from the frustration of juggling multiple tools to manage projects. We believe teams should have one powerful, intuitive platform that handles everything from task tracking to team collaboration. Our mission is to simplify project management and help teams deliver better results.
                </p>
              </Card>
              <Card className="p-8 bg-card/50 backdrop-blur-sm border-border/50">
                <h3 className="text-2xl font-bold text-foreground mb-4">Our Vision</h3>
                <p className="text-muted-foreground leading-relaxed">
                  We envision a world where project management is seamless, intuitive, and accessible to everyone. TaskFlow combines the best features of modern project management tools into one cohesive platform that grows with your team, from startups to enterprises.
                </p>
              </Card>
            </div>

            <Card className="p-8 bg-card/50 backdrop-blur-sm border-border/50">
              <h3 className="text-2xl font-bold text-foreground mb-4">Why TaskFlow?</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[
                  { icon: Zap, title: 'Built for Speed', description: 'Lightning-fast performance that keeps up with your team.' },
                  { icon: Shield, title: 'Security First', description: 'Your data is protected with enterprise-grade security.' },
                  { icon: Infinity, title: 'Scalable', description: 'Grows with your team from startup to enterprise.' },
                ].map((item, index) => (
                  <div key={index} className="text-center">
                    <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 mb-4">
                      <item.icon className="w-6 h-6 text-primary" />
                    </div>
                    <h4 className="font-bold text-foreground mb-2">{item.title}</h4>
                    <p className="text-sm text-muted-foreground">{item.description}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="py-24 sm:py-32 relative">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 1, y: 0 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="text-center max-w-3xl mx-auto mb-20"
          >
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-foreground mb-6">
              Built for Modern Teams
            </h2>
            <p className="text-lg sm:text-xl text-muted-foreground">
              Performance, security, and scale.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {benefits.map((benefit, index) => (
              <motion.div
                key={benefit.title}
                initial={{ opacity: 1, y: 0 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                className="text-center"
              >
                <Card className="p-8 bg-card/50 backdrop-blur-sm border-border/50">
                  <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 mb-6">
                    <benefit.icon className={`w-8 h-8 ${benefit.color}`} />
                  </div>
                  <div className="mb-4">
                    <div className="text-4xl font-bold text-foreground mb-1">{benefit.stat}</div>
                    <div className="text-sm text-muted-foreground uppercase tracking-wider">{benefit.statLabel}</div>
                  </div>
                  <h3 className="text-xl font-bold text-foreground mb-3">{benefit.title}</h3>
                  <p className="text-muted-foreground">{benefit.description}</p>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Use Cases Section */}
      <section className="py-24 sm:py-32 bg-card/30 relative">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 1, y: 0 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="text-center max-w-3xl mx-auto mb-20"
          >
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-foreground mb-6">
              Perfect for Every Team
            </h2>
            <p className="text-lg sm:text-xl text-muted-foreground">
              TaskFlow adapts to your workflow.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl mx-auto">
            {useCases.map((useCase, index) => (
              <motion.div
                key={useCase.title}
                initial={{ opacity: 1, scale: 1 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
              >
                <Card className="h-full p-6 bg-card/50 backdrop-blur-sm border-border/50 hover:border-primary/50 transition-all">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 mb-4">
                    <useCase.icon className="w-6 h-6 text-primary" />
                  </div>
                  <h3 className="text-lg font-bold text-foreground mb-2">{useCase.title}</h3>
                  <p className="text-sm text-muted-foreground">{useCase.description}</p>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="py-24 sm:py-32 relative">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 1, y: 0 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="text-center max-w-3xl mx-auto mb-20"
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-6">
              <Star className="w-4 h-4 text-primary fill-primary" />
              <span className="text-sm font-semibold text-primary">Testimonials</span>
            </div>
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-foreground mb-6">
              What Our Users Say
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl mx-auto">
            {testimonials.map((testimonial, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 1, y: 0 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
              >
                <Card className="h-full p-6 bg-card/50 backdrop-blur-sm border-border/50">
                  <div className="flex gap-1 mb-4">
                    {[...Array(testimonial.rating)].map((_, i) => (
                      <Star key={i} className="w-4 h-4 text-primary fill-primary" />
                    ))}
                  </div>
                  <p className="text-muted-foreground mb-6 italic">
                    "{testimonial.content}"
                  </p>
                  <div className="border-t border-border/50 pt-4">
                    <div className="font-bold text-foreground">{testimonial.name}</div>
                    <div className="text-sm text-muted-foreground">{testimonial.role} • {testimonial.company}</div>
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Product Demo Section */}
      <section className="py-24 sm:py-32 relative">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 1, y: 0 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="text-center max-w-3xl mx-auto mb-20"
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-6">
              <Play className="w-4 h-4 text-primary" />
              <span className="text-sm font-semibold text-primary">See It In Action</span>
            </div>
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-foreground mb-6">
              Experience TaskFlow
            </h2>
            <p className="text-lg sm:text-xl text-muted-foreground">
              See how TaskFlow helps teams collaborate and deliver better results.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 1, scale: 1 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="max-w-5xl mx-auto"
          >
            <Card className="p-2 bg-card/50 backdrop-blur-sm border-border/50 overflow-hidden">
              <div className="relative aspect-video bg-muted/30 rounded-lg overflow-hidden flex items-center justify-center">
                <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-primary/5" />
                <div className="relative z-10 text-center p-8">
                  <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-primary/20 mb-6 mx-auto">
                    <Play className="w-10 h-10 text-primary ml-1" />
                  </div>
                  <h3 className="text-2xl font-bold text-foreground mb-3">Product Demo</h3>
                  <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                    Watch a quick demo to see TaskFlow in action. Learn how teams use our platform to manage projects, track tasks, and collaborate effectively.
                  </p>
                  <Link to="/auth">
                    <Button size="lg" className="bg-primary hover:bg-primary/90 text-primary-foreground">
                      Join Waitlist
                      <ArrowRight className="ml-2 w-5 h-5" />
                    </Button>
                  </Link>
                  <p className="text-sm text-muted-foreground mt-4">
                    Be among the first to access TaskFlow when we launch
                  </p>
                </div>
              </div>
            </Card>
          </motion.div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-24 sm:py-32 relative">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 1, y: 0 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="text-center max-w-3xl mx-auto mb-20"
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-6">
              <CreditCard className="w-4 h-4 text-primary" />
              <span className="text-sm font-semibold text-primary">Pricing</span>
            </div>
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-foreground mb-6">
              Simple, Transparent Pricing
            </h2>
            <p className="text-lg sm:text-xl text-muted-foreground">
              Choose the plan that works best for your team. All prices in EUR. TaskFlow is coming soon - join the waitlist to be notified when we launch.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8 max-w-7xl mx-auto">
            {[
              {
                name: 'Free',
                price: '€0',
                period: 'forever',
                description: 'Perfect for individuals and small teams getting started.',
                features: [
                  'Up to 3 projects',
                  'Unlimited tasks',
                  'Basic team collaboration (up to 3 members)',
                  'File storage (5GB)',
                  'Basic analytics',
                  'Community support',
                ],
                cta: 'Join Waitlist',
                highlighted: false,
                icon: Sparkles,
                gradient: 'from-primary/30 via-primary/10 to-transparent',
                iconBg: 'from-primary/20 to-primary/5',
                hoverBorderColor: 'hover:border-primary/50',
                hoverGlowColor: 'hover:shadow-[0_0_20px_hsl(168_84%_50%_/_0.3)]',
              },
              {
                name: 'Pro',
                price: '€11',
                period: 'per user/month',
                description: 'Ideal for growing teams that need more power.',
                features: [
                  'Unlimited projects',
                  'Advanced task management',
                  'Team collaboration (up to 10 members)',
                  'File storage (100GB)',
                  'Priority email support',
                  'Advanced analytics & reporting',
                  'Custom integrations (API access)',
                  'Meeting recordings (10 hours/month)',
                ],
                cta: 'Join Waitlist',
                highlighted: true,
                icon: Zap,
                gradient: 'from-primary/30 via-primary/10 to-transparent',
                iconBg: 'from-primary/20 to-primary/5',
                hoverBorderColor: 'hover:border-primary/50',
                hoverGlowColor: 'hover:shadow-[0_0_20px_hsl(168_84%_50%_/_0.3)]',
              },
              {
                name: 'Business',
                price: '€25',
                period: 'per user/month',
                description: 'For teams that need advanced features and control.',
                features: [
                  'Everything in Pro',
                  'Unlimited team members',
                  'File storage (500GB)',
                  'Advanced permissions & roles',
                  'Gantt charts & timeline views',
                  'Unlimited meeting recordings',
                  'White-label options',
                  'Dedicated support channel',
                  'Custom workflows',
                  'Advanced security features',
                ],
                cta: 'Join Waitlist',
                highlighted: false,
                icon: Rocket,
                gradient: 'from-primary/30 via-primary/10 to-transparent',
                iconBg: 'from-primary/20 to-primary/5',
                hoverBorderColor: 'hover:border-primary/50',
                hoverGlowColor: 'hover:shadow-[0_0_20px_hsl(168_84%_50%_/_0.3)]',
              },
              {
                name: 'Enterprise',
                price: 'Custom',
                period: 'pricing',
                description: 'For large organizations with advanced needs.',
                features: [
                  'Everything in Business',
                  'Unlimited file storage',
                  'Dedicated account manager',
                  'SLA guarantee (99.9% uptime)',
                  'Custom security controls & compliance',
                  'SSO & advanced authentication',
                  'On-premise deployment options',
                  'Custom integrations & API limits',
                  'Training & onboarding support',
                ],
                cta: 'Contact Sales',
                highlighted: false,
                icon: Building2,
                gradient: 'from-primary/30 via-primary/10 to-transparent',
                iconBg: 'from-primary/20 to-primary/5',
                hoverBorderColor: 'hover:border-primary/50',
                hoverGlowColor: 'hover:shadow-[0_0_20px_hsl(168_84%_50%_/_0.3)]',
              },
            ].map((plan, index) => (
              <motion.div
                key={plan.name}
                initial={{ opacity: 1, y: 0 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                className="group relative"
              >
                {plan.highlighted && (
                  <div className="absolute -top-4 left-1/2 transform -translate-x-1/2 px-4 py-1 bg-primary text-primary-foreground text-sm font-semibold rounded-full z-20 shadow-lg">
                    Most Popular
                  </div>
                )}
                <Card className={`h-full p-8 bg-card/50 backdrop-blur-sm border-border/50 ${plan.highlighted ? 'border-primary/50 shadow-[0_0_30px_hsl(168_84%_50%_/_0.2)]' : ''} ${plan.hoverBorderColor} transition-all duration-300 ${plan.hoverGlowColor} overflow-hidden relative`}>
                  <div className={`absolute inset-0 bg-gradient-to-br ${plan.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />
                  <div className="relative z-10">
                    <div className={`inline-flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-br ${plan.iconBg} mb-4`}>
                      <plan.icon className="w-6 h-6 text-primary" />
                    </div>
                    <h3 className="text-2xl font-bold text-foreground mb-2">{plan.name}</h3>
                    <div className="mb-2">
                      <span className="text-5xl font-bold text-foreground">{plan.price}</span>
                      {plan.period !== 'forever' && plan.period !== 'pricing' && (
                        <span className="text-muted-foreground ml-2">/{plan.period}</span>
                      )}
                    </div>
                    <p className="text-muted-foreground text-sm mb-6">{plan.description}</p>
                    <ul className="space-y-4 mb-8">
                      {plan.features.map((feature, idx) => (
                        <li key={idx} className="flex items-start gap-3">
                          <Check className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                          <span className="text-muted-foreground">{feature}</span>
                        </li>
                      ))}
                    </ul>
                    <Link to="/auth" className="block">
                      <Button
                        className={`w-full ${plan.highlighted ? 'bg-primary hover:bg-primary/90 text-primary-foreground' : ''}`}
                        variant={plan.highlighted ? 'default' : 'outline'}
                        size="lg"
                      >
                        {plan.cta}
                      </Button>
                    </Link>
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Resources Section */}
      <section id="resources" className="py-24 sm:py-32 relative">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 1, y: 0 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="text-center max-w-3xl mx-auto mb-20"
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-6">
              <FileText className="w-4 h-4 text-primary" />
              <span className="text-sm font-semibold text-primary">Resources</span>
            </div>
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-foreground mb-6">
              Helpful Resources
            </h2>
            <p className="text-lg sm:text-xl text-muted-foreground">
              Everything you need to get started and succeed with TaskFlow.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
            {[
              {
                title: 'Documentation',
                description: 'Comprehensive guides and API documentation to help you get the most out of TaskFlow.',
                icon: FileText,
              },
              {
                title: 'Blog',
                description: 'Tips, tutorials, and insights on project management, productivity, and team collaboration.',
                icon: MessageSquare,
              },
              {
                title: 'Video Tutorials',
                description: 'Step-by-step video guides to help you master TaskFlow features and workflows.',
                icon: Play,
              },
              {
                title: 'Community Forum',
                description: 'Connect with other TaskFlow users, share tips, and get help from the community.',
                icon: Users,
              },
              {
                title: 'Webinars',
                description: 'Join live webinars and learn best practices from our team and industry experts.',
                icon: Calendar,
              },
              {
                title: 'Support Center',
                description: 'Get help when you need it with our comprehensive support center and knowledge base.',
                icon: HelpCircle,
              },
            ].map((resource, index) => (
              <motion.div
                key={resource.title}
                initial={{ opacity: 1, y: 0 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
              >
                <Card className="h-full p-6 bg-card/50 backdrop-blur-sm border-border/50 hover:border-primary/50 transition-all">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 mb-4">
                    <resource.icon className="w-6 h-6 text-primary" />
                  </div>
                  <h3 className="text-lg font-bold text-foreground mb-2">{resource.title}</h3>
                  <p className="text-sm text-muted-foreground">{resource.description}</p>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="py-24 sm:py-32 bg-card/30 relative">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 1, y: 0 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="text-center max-w-3xl mx-auto mb-20"
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-6">
              <HelpCircle className="w-4 h-4 text-primary" />
              <span className="text-sm font-semibold text-primary">FAQ</span>
            </div>
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-foreground mb-6">
              Frequently Asked Questions
            </h2>
            <p className="text-lg sm:text-xl text-muted-foreground">
              Everything you need to know about TaskFlow.
            </p>
          </motion.div>

          <div className="max-w-3xl mx-auto">
            <Accordion type="single" collapsible className="w-full">
              {[
                {
                  question: 'What is TaskFlow?',
                  answer: 'TaskFlow is a comprehensive project management platform that helps teams organize projects, track tasks, collaborate in real-time, and deliver better results. It combines task management, team collaboration, meeting scheduling, and analytics in one powerful tool.',
                },
                {
                  question: 'Is there a free plan?',
                  answer: 'Yes! TaskFlow will offer a free plan that includes up to 3 projects, unlimited tasks, basic team collaboration, and 5GB of file storage. Perfect for individuals and small teams getting started.',
                },
                {
                  question: 'When will TaskFlow be available?',
                  answer: 'TaskFlow is currently in development and will be launching soon! Join our waitlist to be notified as soon as we\'re ready. Early waitlist members will get priority access when we launch.',
                },
                {
                  question: 'How does TaskFlow compare to other project management tools?',
                  answer: 'TaskFlow offers an all-in-one solution that combines project management, task tracking, team chat, meetings, notes, and analytics. Unlike tools that focus on one aspect, TaskFlow provides everything your team needs in one integrated platform.',
                },
                {
                  question: 'Is my data secure?',
                  answer: 'Yes, security is our top priority. TaskFlow uses 256-bit encryption, follows industry best practices, and complies with data protection regulations. Your data is encrypted both in transit and at rest.',
                },
                {
                  question: 'Can I integrate TaskFlow with other tools?',
                  answer: 'Yes! TaskFlow offers integrations with popular tools and services. Pro and Enterprise plans include access to our API and custom integrations. Contact us to learn more about specific integrations you need.',
                },
                {
                  question: 'What kind of support do you offer?',
                  answer: 'Free plan users have access to our community support and documentation. Pro plan users get priority email support, and Enterprise customers receive dedicated account management and SLA guarantees.',
                },
                {
                  question: 'Can I cancel my subscription anytime?',
                  answer: 'Yes, you can cancel your subscription at any time. There are no long-term contracts or cancellation fees. You\'ll continue to have access to your plan features until the end of your billing period.',
                },
              ].map((faq, index) => (
                <AccordionItem key={index} value={`item-${index}`} className="border-border/50">
                  <AccordionTrigger className="text-left font-semibold text-foreground hover:no-underline">
                    {faq.question}
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground leading-relaxed">
                    {faq.answer}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="py-24 sm:py-32 relative">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 1, y: 0 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="text-center max-w-3xl mx-auto mb-20"
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-6">
              <MessageSquare className="w-4 h-4 text-primary" />
              <span className="text-sm font-semibold text-primary">Contact</span>
            </div>
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-foreground mb-6">
              Get in Touch
            </h2>
            <p className="text-lg sm:text-xl text-muted-foreground">
              Have questions? We'd love to hear from you.
            </p>
          </motion.div>

          <div className="max-w-2xl mx-auto">
            <Card className="p-8 bg-card/50 backdrop-blur-sm border-border/50">
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-bold text-foreground mb-4">Contact Information</h3>
                  <div className="space-y-4">
                    <div className="flex items-start gap-4">
                      <div className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-gradient-to-br from-primary/20 to-primary/5">
                        <MessageSquare className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <div className="font-semibold text-foreground mb-1">Email</div>
                        <a href="mailto:hello@taskflow.com" className="text-muted-foreground hover:text-primary transition-colors">
                          hello@taskflow.com
                        </a>
                      </div>
                    </div>
                    <div className="flex items-start gap-4">
                      <div className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-gradient-to-br from-primary/20 to-primary/5">
                        <Building2 className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <div className="font-semibold text-foreground mb-1">Support</div>
                        <a href="mailto:support@taskflow.com" className="text-muted-foreground hover:text-primary transition-colors">
                          support@taskflow.com
                        </a>
                      </div>
                    </div>
                    <div className="flex items-start gap-4">
                      <div className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-gradient-to-br from-primary/20 to-primary/5">
                        <Users className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <div className="font-semibold text-foreground mb-1">Sales</div>
                        <a href="mailto:sales@taskflow.com" className="text-muted-foreground hover:text-primary transition-colors">
                          sales@taskflow.com
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="pt-6 border-t border-border/50">
                  <p className="text-muted-foreground mb-6">
                    For general inquiries, partnership opportunities, or media requests, please reach out to us. We typically respond within 24 hours.
                  </p>
                  <Link to="/auth">
                    <Button className="w-full bg-primary hover:bg-primary/90 text-primary-foreground">
                      Join Waitlist
                      <ArrowRight className="ml-2 w-5 h-5" />
                    </Button>
                  </Link>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="py-24 sm:py-32 bg-card/30 border-t border-border/50">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-foreground mb-6">
              Ready to Join the Waitlist?
            </h2>
            <p className="text-lg sm:text-xl text-muted-foreground mb-10">
              Be among the first to experience TaskFlow when we launch. Join the waitlist to get early access and updates.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link to="/auth">
                <Button 
                  size="lg" 
                  className="bg-primary hover:bg-primary/90 text-primary-foreground text-lg px-10 h-14"
                >
                  Join Waitlist
                  <ArrowRight className="ml-2 w-5 h-5" />
                </Button>
              </Link>
            </div>
            <p className="text-sm text-muted-foreground mt-6">
              We'll notify you as soon as TaskFlow is available
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/50 bg-card/30 py-12">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
            {/* Brand Column */}
            <div className="col-span-1">
              <div className="flex items-center gap-3 mb-4">
                <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-[hsl(180_70%_45%)] shadow-glow">
                  <FolderKanban className="w-5 h-5 text-primary-foreground" />
                </div>
                <span className="text-xl font-bold text-foreground">TaskFlow</span>
              </div>
              <p className="text-muted-foreground text-sm mb-4">
                The complete project management platform for modern teams.
              </p>
              <div className="flex gap-4">
                <a href="#" className="text-muted-foreground hover:text-primary transition-colors" aria-label="Twitter">
                  <Twitter className="w-5 h-5" />
                </a>
                <a href="#" className="text-muted-foreground hover:text-primary transition-colors" aria-label="LinkedIn">
                  <Linkedin className="w-5 h-5" />
                </a>
                <a href="#" className="text-muted-foreground hover:text-primary transition-colors" aria-label="GitHub">
                  <Github className="w-5 h-5" />
                </a>
              </div>
            </div>

            {/* Product Column */}
            <div>
              <h4 className="font-semibold text-foreground mb-4">Product</h4>
              <ul className="space-y-3">
                <li>
                  <a href="#features" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                    Features
                  </a>
                </li>
                <li>
                  <a href="#pricing" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                    Pricing
                  </a>
                </li>
                <li>
                  <a href="#faq" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                    FAQ
                  </a>
                </li>
                <li>
                  <Link to="/auth" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                    Join Waitlist
                  </Link>
                </li>
              </ul>
            </div>

            {/* Resources Column */}
            <div>
              <h4 className="font-semibold text-foreground mb-4">Resources</h4>
              <ul className="space-y-3">
                <li>
                  <a href="#" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                    Documentation
                  </a>
                </li>
                <li>
                  <a href="#" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                    Blog
                  </a>
                </li>
                <li>
                  <a href="#" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                    Guides
                  </a>
                </li>
                <li>
                  <a href="#" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                    Support
                  </a>
                </li>
                <li>
                  <a href="#" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                    Changelog
                  </a>
                </li>
              </ul>
            </div>

            {/* Legal Column */}
            <div>
              <h4 className="font-semibold text-foreground mb-4">Legal</h4>
              <ul className="space-y-3">
                <li>
                  <a href="#" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                    Privacy Policy
                  </a>
                </li>
                <li>
                  <a href="#" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                    Terms of Service
                  </a>
                </li>
                <li>
                  <a href="#" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                    Cookie Policy
                  </a>
                </li>
                <li>
                  <a href="#" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                    Security
                  </a>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="border-t border-border/50 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              © {new Date().getFullYear()} TaskFlow. All rights reserved.
            </p>
            <div className="flex items-center gap-6 text-sm text-muted-foreground">
              <a href="#" className="hover:text-primary transition-colors">Status</a>
              <a href="#" className="hover:text-primary transition-colors">Contact</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
