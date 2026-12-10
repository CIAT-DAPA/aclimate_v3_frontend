def remote = [:]

pipeline {

    agent any

    environment {
        user = credentials('aclimate_v3_herschel_user')
        host = credentials('aclimate_v3_herschel_host')
        name = credentials('aclimate_v3_herschel_host')
        ssh_key = credentials('aclimate_v3_herschel_key')
    }

    stages {
        stage('Ssh to connect Herschel server') {
            steps {
                script {
                    // Set up remote SSH connection parameters
                    remote.allowAnyHosts = true
                    remote.identityFile = ssh_key
                    remote.user = user
                    remote.name = name
                    remote.host = host

                }
            }
        }
        stage('Update Code') {
            steps {
                script {
                    try {
                        sshCommand remote: remote, command: """
                            cd /var/www/aclimate/aclimate_v3_frontend_pe/
                            git checkout aclimate_peru
                            git pull origin aclimate_peru
                        """
                    } catch (Exception e) {
                        echo "Git Pull Error: ${e.message}"
                        error("Failed to update code: ${e.message}")
                    }
                }
            }
        }
        stage('Download latest release') {
            steps {
                script {
                    sshCommand remote: remote, command: """
                        cd /var/www/aclimate/aclimate_v3_frontend_pe/src
                        source /home/aclimate_v3/miniforge3/etc/profile.d/conda.sh
                        conda activate /home/aclimate_v3/miniforge3/envs/aclimate_v3
                        npm install
                        npm run build
                        cd /var/www/aclimate/aclimate_v3_frontend_pe
                        sudo systemctl stop aclimate_peru.service   
                        sudo systemctl start aclimate_peru.service
                    """
                }
            }
        }
    }

    post {
        failure {
            script {
                echo 'fail :c'
            }
        }

        success {
            script {
                echo 'everything went very well!!'
            }
        }
    }

}
