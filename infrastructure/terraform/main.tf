
terraform {
  required_version = ">= 1.5.0"

  required_providers {
    vercel = {
      source  = "vercel/vercel"
      version = "~> 5.0"
    }

    mongodbatlas = {
      source  = "mongodb/mongodbatlas"
      version = "~> 2.2"
    }

    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.0"
    }
  }
}

provider "vercel" {}
provider "mongodbatlas" {}
provider "cloudflare" {}  


# The whole app (pages + API route handlers) is one Next.js project at the repository root.
resource "vercel_project" "web" {
  name          = "beaver-savings"
  framework     = "nextjs"
  build_command = "yarn build"

  git_repository = {
    type              = "github"
    repo              = "rodrigosantos003/beaver-savings"
    production_branch = "main"
  }
}

resource "mongodbatlas_advanced_cluster" "beaver_savings" {
  project_id   = "6a81c1bdc184ca88f14dfe30"
  name         = "Cluster0"
  cluster_type = "REPLICASET"

  replication_specs = [
    {
      region_configs = [
        {
          provider_name         = "TENANT"
          backing_provider_name = "AWS"
          region_name           = "EU_CENTRAL_1"
          priority              = 7
          electable_specs = {
            instance_size = "M0"
          }
        }
      ]
    }
  ]
}

variable "cloudflare_zone_id" {
  type        = string
  description = "Zone ID do domínio raiz na Cloudflare"
}

variable "app_domain" {
  type        = string
  description = "Subdomínio completo da app, ex.: app.exemplo.com"
}

resource "vercel_project_domain" "app" {
  project_id = vercel_project.web.id
  domain     = var.app_domain
}

data "vercel_domain_config" "app" {
  project_id_or_name = vercel_project.web.id
  domain             = vercel_project_domain.app.domain
}

resource "cloudflare_dns_record" "app" {
  zone_id = var.cloudflare_zone_id
  name    = var.app_domain
  type    = "CNAME"
  content = trimsuffix(data.vercel_domain_config.app.recommended_cname, ".")
  ttl     = 1 # automático
  proxied = false
}